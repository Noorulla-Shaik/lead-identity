import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { unstable_cache } from "next/cache";
import { fetchOptimizedPortrait } from "@/lib/sheets-core.mjs";

export interface CachedPortraitRecord {
  webpBase64: string;
  rawSha256: string;
  etag: string;
  lastModified: string;
  fetchedAt: number;
  sourceHash: string;
}

const DEFAULT_IMAGE_REFRESH_SECONDS = 3600;
const DEFAULT_MAX_PORTRAIT_STALE_SECONDS = 86400 * 7; // 7 days bounded stale retention for portraits
const MAX_MEMORY_ENTRIES = 64;

interface GlobalPortraitCacheStore {
  memory: Map<string, CachedPortraitRecord>;
  inFlight: Map<string, Promise<CachedPortraitRecord>>;
}

const globalPortraitKey = "__leadIdentityPortraitCacheStoreV2";
const g = globalThis as typeof globalThis & {
  [globalPortraitKey]?: GlobalPortraitCacheStore;
};

if (!g[globalPortraitKey]) {
  g[globalPortraitKey] = {
    memory: new Map(),
    inFlight: new Map(),
  };
}

const store = g[globalPortraitKey]!;

export function getImageRefreshIntervalSeconds(): number {
  const raw = Number(
    process.env.IMAGE_REFRESH_INTERVAL_SECONDS || DEFAULT_IMAGE_REFRESH_SECONDS
  );
  if (Number.isFinite(raw) && raw >= 1) {
    return Math.floor(raw);
  }
  return DEFAULT_IMAGE_REFRESH_SECONDS;
}

function rememberInMemory(
  key: string,
  record: CachedPortraitRecord,
  mem: Map<string, CachedPortraitRecord>
) {
  if (mem.has(key)) mem.delete(key);
  mem.set(key, record);
  while (mem.size > MAX_MEMORY_ENTRIES) {
    const oldestKey = mem.keys().next().value;
    if (oldestKey) mem.delete(oldestKey);
    else break;
  }
}

function readTempPortrait(
  cacheDir: string,
  slug: string,
  sourceHash: string
): CachedPortraitRecord | null {
  try {
    const filePath = path.join(cacheDir, `${slug}-${sourceHash}.json`);
    if (!fs.existsSync(filePath)) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as CachedPortraitRecord;
    if (!parsed?.webpBase64 || parsed.sourceHash !== sourceHash) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeTempPortrait(cacheDir: string, slug: string, record: CachedPortraitRecord): void {
  try {
    fs.mkdirSync(cacheDir, { recursive: true });
    const targetPath = path.join(cacheDir, `${slug}-${record.sourceHash}.json`);
    const tmpPath = path.join(cacheDir, `.${slug}.${process.pid}.${Date.now()}.tmp.json`);
    fs.writeFileSync(tmpPath, JSON.stringify(record), "utf8");
    fs.renameSync(tmpPath, targetPath);
  } catch {
    // Non-fatal in read-only environments
  }
}

export function createIsolatedPortraitStore(): GlobalPortraitCacheStore {
  return {
    memory: new Map(),
    inFlight: new Map(),
  };
}

/**
 * Resolves, optimizes (EXIF-stripped WebP), and caches a member's remote portrait.
 * Keyed by `(slug, sourceHash)` so changing the URL in Google Sheets immediately
 * invalidates the previous portrait reference.
 */
export async function resolveMemberPortrait({
  slug,
  sourceUrl,
  sourceHash,
  fetchImpl = fetch,
  nowMs = Date.now(),
  refreshIntervalSeconds = getImageRefreshIntervalSeconds(),
  maxStaleSeconds = DEFAULT_MAX_PORTRAIT_STALE_SECONDS,
  cacheDir = path.join(os.tmpdir(), "lead-identity-cache", "portraits"),
  useNextDataCache = true,
  localStore = store,
}: {
  slug: string;
  sourceUrl: string;
  sourceHash: string;
  fetchImpl?: typeof fetch;
  nowMs?: number;
  refreshIntervalSeconds?: number;
  maxStaleSeconds?: number;
  cacheDir?: string;
  useNextDataCache?: boolean;
  localStore?: GlobalPortraitCacheStore;
}): Promise<{ buffer: Buffer; etag: string; stale: boolean } | null> {
  const key = `${slug}:${sourceHash}`;
  const refreshMs = refreshIntervalSeconds * 1000;
  const maxStaleMs = maxStaleSeconds * 1000;

  const getExisting = (): CachedPortraitRecord | null => {
    const inMem = localStore.memory.get(key);
    if (inMem) return inMem;
    const disk = readTempPortrait(cacheDir, slug, sourceHash);
    if (disk) {
      rememberInMemory(key, disk, localStore.memory);
    }
    return disk;
  };

  const existing = getExisting();
  if (existing && nowMs - existing.fetchedAt < refreshMs) {
    return {
      buffer: Buffer.from(existing.webpBase64, "base64"),
      etag: `"${sourceHash}-${existing.rawSha256.slice(0, 8)}"`,
      stale: false,
    };
  }

  const runSingleFlight = async (): Promise<CachedPortraitRecord> => {
    const inflight = localStore.inFlight.get(key);
    if (inflight) return inflight;

    const promise = (async () => {
      const prevMeta = getExisting();
      const outcome = await fetchOptimizedPortrait(sourceUrl, {
        prevMeta: prevMeta ? { etag: prevMeta.etag, lastModified: prevMeta.lastModified } : null,
        fetchImpl,
      });

      let record: CachedPortraitRecord;
      const execNow = Date.now();
      if (outcome.status === "not_modified" && prevMeta) {
        record = { ...prevMeta, fetchedAt: execNow };
      } else if (outcome.status === "updated") {
        record = {
          webpBase64: outcome.webpBase64,
          rawSha256: outcome.rawSha256,
          etag: outcome.etag,
          lastModified: outcome.lastModified,
          fetchedAt: execNow,
          sourceHash,
        };
      } else {
        throw new Error("Received 304 Not Modified without a valid cached portrait");
      }

      rememberInMemory(key, record, localStore.memory);
      writeTempPortrait(cacheDir, slug, record);
      return record;
    })();

    localStore.inFlight.set(key, promise);
    try {
      return await promise;
    } finally {
      localStore.inFlight.delete(key);
    }
  };

  if (!existing && useNextDataCache) {
    try {
      const cachedPortraitFn = unstable_cache(
        async () => runSingleFlight(),
        ["lead-member-portrait", slug, sourceHash, String(refreshIntervalSeconds)],
        {
          revalidate: refreshIntervalSeconds,
          tags: ["member-portraits", `portrait:${slug}`],
        }
      );
      const cold = await cachedPortraitFn();
      rememberInMemory(key, cold, localStore.memory);
      writeTempPortrait(cacheDir, slug, cold);

      if (nowMs - cold.fetchedAt < refreshMs) {
        return {
          buffer: Buffer.from(cold.webpBase64, "base64"),
          etag: `"${sourceHash}-${cold.rawSha256.slice(0, 8)}"`,
          stale: false,
        };
      }
    } catch (err) {
      console.warn(
        `[portraits-runtime] Cold-start portrait fetch failed for "${slug}": ${
          err instanceof Error ? err.message : String(err)
        }`
      );
      return null;
    }
  }

  try {
    const record = await runSingleFlight();
    return {
      buffer: Buffer.from(record.webpBase64, "base64"),
      etag: `"${sourceHash}-${record.rawSha256.slice(0, 8)}"`,
      stale: false,
    };
  } catch (err) {
    const staleBackup = getExisting();
    if (staleBackup && nowMs - staleBackup.fetchedAt <= maxStaleMs) {
      console.warn(
        `[portraits-runtime] Upstream portrait fetch failed for "${slug}"; serving bounded stale WebP: ${
          err instanceof Error ? err.message : String(err)
        }`
      );
      return {
        buffer: Buffer.from(staleBackup.webpBase64, "base64"),
        etag: `"${sourceHash}-${staleBackup.rawSha256.slice(0, 8)}"`,
        stale: true,
      };
    }

    console.warn(
      `[portraits-runtime] Portrait unavailable for "${slug}": ${
        err instanceof Error ? err.message : String(err)
      }`
    );
    return null;
  }
}
