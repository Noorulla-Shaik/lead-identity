import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import {
  RESERVED_ROUTE_SLUGS,
  SLUG_REGEX,
  fetchPublishedCsvRows,
  transformSheetRowsToRuntimeData,
} from "@/lib/sheets-core.mjs";
import { validateMembersCollection } from "@/lib/validation";
import type { MemberRecord, PortraitSourceDescriptor } from "@/types/member";

export interface RuntimeDirectorySnapshot {
  members: MemberRecord[];
  portraitSources: Record<string, PortraitSourceDescriptor>;
  version: string;
  fetchedAt: number;
  stale?: boolean;
}

const DEFAULT_SYNC_INTERVAL_SECONDS = 300;
const DEFAULT_MAX_STALE_SECONDS = 86400; // 24h bounded stale retention during upstream outage
const FAILURE_COOLDOWN_MAX_MS = 15_000;

interface GlobalDirectoryCacheStore {
  lastValidByKey: Map<string, RuntimeDirectorySnapshot>;
  inFlight: Map<string, Promise<RuntimeDirectorySnapshot>>;
  lastFailureAt: Map<string, number>;
}

const globalStoreKey = "__leadIdentityDirectoryCacheStoreV2";
const g = globalThis as typeof globalThis & {
  [globalStoreKey]?: GlobalDirectoryCacheStore;
};

if (!g[globalStoreKey]) {
  g[globalStoreKey] = {
    lastValidByKey: new Map(),
    inFlight: new Map(),
    lastFailureAt: new Map(),
  };
}

const store = g[globalStoreKey]!;

export function getSyncIntervalSeconds(): number {
  const raw = Number(process.env.SYNC_INTERVAL_SECONDS || DEFAULT_SYNC_INTERVAL_SECONDS);
  if (Number.isFinite(raw) && raw >= 1) {
    return Math.floor(raw);
  }
  return DEFAULT_SYNC_INTERVAL_SECONDS;
}

export function getMaxStaleSeconds(): number {
  const raw = Number(process.env.STALE_MAX_AGE_SECONDS || DEFAULT_MAX_STALE_SECONDS);
  if (Number.isFinite(raw) && raw >= 60) {
    return Math.floor(raw);
  }
  return DEFAULT_MAX_STALE_SECONDS;
}

function getTempSnapshotPath(cacheDir: string, csvUrlHash: string): string {
  return path.join(cacheDir, `directory-${csvUrlHash}.json`);
}

function readPersistedSnapshot(
  cacheDir: string,
  csvUrlHash: string
): RuntimeDirectorySnapshot | null {
  try {
    const filePath = getTempSnapshotPath(cacheDir, csvUrlHash);
    if (!fs.existsSync(filePath)) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as RuntimeDirectorySnapshot;
    if (!Array.isArray(parsed?.members) || typeof parsed?.fetchedAt !== "number") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writePersistedSnapshot(
  cacheDir: string,
  csvUrlHash: string,
  snapshot: RuntimeDirectorySnapshot
): void {
  try {
    fs.mkdirSync(cacheDir, { recursive: true });
    const targetPath = getTempSnapshotPath(cacheDir, csvUrlHash);
    const tmpPath = path.join(cacheDir, `.directory.${process.pid}.${Date.now()}.tmp.json`);
    fs.writeFileSync(tmpPath, JSON.stringify(snapshot), "utf8");
    fs.renameSync(tmpPath, targetPath);
  } catch {
    // Non-fatal in read-only environments; memory + Next.js Data Cache remain active
  }
}

async function fetchAndValidateDirectory(
  csvUrl: string,
  {
    fetchImpl = fetch,
    nowMs = Date.now(),
    excludeDemo = process.env.EXCLUDE_DEMO_PROFILES === "true",
  }: {
    fetchImpl?: typeof fetch;
    nowMs?: number;
    excludeDemo?: boolean;
  } = {}
): Promise<RuntimeDirectorySnapshot> {
  const rows = await fetchPublishedCsvRows(csvUrl, fetchImpl);
  const { members, portraitSources, version } = transformSheetRowsToRuntimeData(rows, {
    excludeDemo,
  });
  validateMembersCollection(members);

  return {
    members,
    portraitSources,
    version,
    fetchedAt: nowMs,
  };
}

/**
 * Runtime Google Sheets directory resolver with:
 * 1) Fresh memory + `/tmp` TTL hit (`< SYNC_INTERVAL_SECONDS`, 0 upstream calls)
 * 2) Cross-instance Next.js persistent Data Cache warm check on cold starts
 * 3) Synchronous single-flight refresh on expiry (immediate new slugs & 404s without stale lag)
 * 4) Bounded stale retention (`STALE_MAX_AGE_SECONDS`) with cooldown backoff on outages
 */
export async function resolveDirectorySnapshot({
  csvUrl = process.env.GOOGLE_SHEETS_CSV_URL?.trim() || "",
  fetchImpl = fetch,
  nowMs = Date.now(),
  syncIntervalSeconds = getSyncIntervalSeconds(),
  maxStaleSeconds = getMaxStaleSeconds(),
  cacheDir = path.join(os.tmpdir(), "lead-identity-cache"),
  useNextDataCache = true,
  excludeDemo = process.env.EXCLUDE_DEMO_PROFILES === "true",
  localStore = store,
}: {
  csvUrl?: string;
  fetchImpl?: typeof fetch;
  nowMs?: number;
  syncIntervalSeconds?: number;
  maxStaleSeconds?: number;
  cacheDir?: string;
  useNextDataCache?: boolean;
  excludeDemo?: boolean;
  localStore?: GlobalDirectoryCacheStore;
} = {}): Promise<RuntimeDirectorySnapshot> {
  if (!csvUrl) {
    return {
      members: [],
      portraitSources: {},
      version: "unconfigured",
      fetchedAt: nowMs,
    };
  }

  const csvUrlHash = crypto.createHash("sha256").update(csvUrl).digest("hex").slice(0, 12);
  const syncIntervalMs = syncIntervalSeconds * 1000;
  const maxStaleMs = maxStaleSeconds * 1000;
  const cacheKey = `${csvUrlHash}:${excludeDemo ? "nodemo" : "all"}`;

  const getBackup = (): RuntimeDirectorySnapshot | null => {
    const inMem = localStore.lastValidByKey.get(cacheKey) || null;
    if (inMem) return inMem;
    const disk = readPersistedSnapshot(cacheDir, csvUrlHash);
    if (disk) {
      localStore.lastValidByKey.set(cacheKey, disk);
    }
    return localStore.lastValidByKey.get(cacheKey) || null;
  };

  // 1. Warm memory / tmp TTL check
  const localBackup = getBackup();
  if (localBackup && nowMs - localBackup.fetchedAt < syncIntervalMs) {
    return localBackup;
  }

  // 2. Cooldown backoff during temporary upstream outage
  const lastFail = localStore.lastFailureAt.get(cacheKey) || 0;
  const cooldownMs = Math.min(FAILURE_COOLDOWN_MAX_MS, syncIntervalMs);
  if (localBackup && lastFail > 0 && nowMs - lastFail < cooldownMs) {
    if (nowMs - localBackup.fetchedAt <= maxStaleMs) {
      return { ...localBackup, stale: true };
    }
  }

  const runSingleFlightFetch = async (): Promise<RuntimeDirectorySnapshot> => {
    const existingFlight = localStore.inFlight.get(cacheKey);
    if (existingFlight) {
      return existingFlight;
    }

    const promise = (async () => {
      const fresh = await fetchAndValidateDirectory(csvUrl, {
        fetchImpl,
        nowMs: Date.now(),
        excludeDemo,
      });
      localStore.lastValidByKey.set(cacheKey, fresh);
      localStore.lastFailureAt.delete(cacheKey);
      writePersistedSnapshot(cacheDir, csvUrlHash, fresh);
      return fresh;
    })();

    localStore.inFlight.set(cacheKey, promise);
    try {
      return await promise;
    } finally {
      localStore.inFlight.delete(cacheKey);
    }
  };

  // 3. On cold start with no local backup yet, consult Next.js persistent Data Cache first
  if (!localBackup && useNextDataCache) {
    try {
      const coldStartFetcher = unstable_cache(
        async () => runSingleFlightFetch(),
        [
          "lead-sheets-directory",
          csvUrlHash,
          String(syncIntervalSeconds),
          excludeDemo ? "nodemo" : "all",
        ],
        {
          revalidate: syncIntervalSeconds,
          tags: ["members-directory"],
        }
      );

      const persisted = await coldStartFetcher();
      localStore.lastValidByKey.set(cacheKey, persisted);
      writePersistedSnapshot(cacheDir, csvUrlHash, persisted);

      if (nowMs - persisted.fetchedAt < syncIntervalMs) {
        return persisted;
      }
    } catch (err) {
      localStore.lastFailureAt.set(cacheKey, nowMs);
      console.error(
        `[members-runtime] Initial Google Sheets fetch failed:`,
        err instanceof Error ? err.message : String(err)
      );
      throw err;
    }
  }

  // 4. Synchronous refresh on cache expiry so newly added slugs & 404s take effect immediately
  try {
    return await runSingleFlightFetch();
  } catch (err) {
    localStore.lastFailureAt.set(cacheKey, nowMs);
    const fallback = getBackup();

    if (fallback && nowMs - fallback.fetchedAt <= maxStaleMs) {
      console.warn(
        `[members-runtime] Google Sheets refresh failed; serving bounded stale snapshot: ${
          err instanceof Error ? err.message : String(err)
        }`
      );
      return { ...fallback, stale: true };
    }

    console.error(
      `[members-runtime] Google Sheets fetch failed with no valid stale fallback within ${maxStaleSeconds}s:`,
      err instanceof Error ? err.message : String(err)
    );
    throw err;
  }
}

export function createIsolatedDirectoryStore(): GlobalDirectoryCacheStore {
  return {
    lastValidByKey: new Map(),
    inFlight: new Map(),
    lastFailureAt: new Map(),
  };
}

const getRequestCachedDirectory = cache(async (): Promise<RuntimeDirectorySnapshot> => {
  return resolveDirectorySnapshot();
});

export async function getAllMembers(): Promise<MemberRecord[]> {
  try {
    const snapshot = await getRequestCachedDirectory();
    return snapshot.members;
  } catch {
    return [];
  }
}

export async function getMemberBySlug(slug: string): Promise<MemberRecord | undefined> {
  if (!SLUG_REGEX.test(slug) || RESERVED_ROUTE_SLUGS.has(slug)) {
    return undefined;
  }
  const members = await getAllMembers();
  return members.find((member) => member.slug === slug);
}

export async function getMemberWithPortraitSource(slug: string): Promise<{
  member: MemberRecord;
  portraitSource: PortraitSourceDescriptor | null;
} | null> {
  if (!SLUG_REGEX.test(slug) || RESERVED_ROUTE_SLUGS.has(slug)) {
    return null;
  }
  try {
    const snapshot = await getRequestCachedDirectory();
    const member = snapshot.members.find((item) => item.slug === slug);
    if (!member) return null;
    return {
      member,
      portraitSource: snapshot.portraitSources[slug] ?? null,
    };
  } catch {
    return null;
  }
}

export async function getDirectoryStatus(): Promise<{
  version: string;
  count: number;
  fetchedAt: number;
  stale: boolean;
}> {
  try {
    const snapshot = await getRequestCachedDirectory();
    return {
      version: snapshot.version,
      count: snapshot.members.length,
      fetchedAt: snapshot.fetchedAt,
      stale: Boolean(snapshot.stale),
    };
  } catch {
    return {
      version: "error",
      count: 0,
      fetchedAt: Date.now(),
      stale: true,
    };
  }
}
