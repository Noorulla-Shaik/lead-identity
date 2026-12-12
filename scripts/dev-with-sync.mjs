import { spawn } from "node:child_process";
import path from "node:path";
import { loadEnvFiles } from "./lib/sheets-sync.mjs";
import { runMemberSync } from "./sync-members.mjs";

loadEnvFiles();

const DEFAULT_INTERVAL_SECONDS = 10;
const parsedInterval = Number(process.env.SYNC_INTERVAL_SECONDS || DEFAULT_INTERVAL_SECONDS);
const syncIntervalSeconds =
  Number.isFinite(parsedInterval) && parsedInterval >= 5
    ? parsedInterval
    : DEFAULT_INTERVAL_SECONDS;
const syncIntervalMs = syncIntervalSeconds * 1000;

let isSyncing = false;
let shuttingDown = false;
let timerId = null;

function stamp() {
  return new Date().toLocaleTimeString();
}

async function performDevSync(isInitial = false) {
  if (isSyncing || shuttingDown) return;
  isSyncing = true;

  try {
    const result = await runMemberSync({ quietIfUnchanged: !isInitial });
    if (result.skipped) {
      console.warn(
        `[auto-sync ${stamp()}] GOOGLE_SHEETS_CSV_URL is not set in .env.local — automatic sync skipped.`
      );
      return;
    }

    if (result.changed) {
      console.log(
        `[auto-sync ${stamp()}] Updated src/data/members.json (${result.count} published member${
          result.count === 1 ? "" : "s"
        }).`
      );
    } else if (isInitial) {
      console.log(
        `[auto-sync ${stamp()}] Initial sync complete (${result.count} published member${
          result.count === 1 ? "" : "s"
        }, no changes).`
      );
    } else {
      console.log(
        `[auto-sync ${stamp()}] Checked Google Sheets — no changes (${result.count} published).`
      );
    }
  } catch (err) {
    console.error(
      `[auto-sync ${stamp()}] Sync failed (preserving last valid dataset): ${err.message || err}`
    );
  } finally {
    isSyncing = false;
  }
}

async function main() {
  console.log(
    `[auto-sync] Starting LEAD Identity local sync (interval: ${syncIntervalSeconds}s, image refresh: ${
      process.env.IMAGE_REFRESH_INTERVAL_SECONDS || 60
    }s)...`
  );

  // Initial sync before launching Next.js dev server
  await performDevSync(true);

  const nextBin = path.resolve(process.cwd(), "node_modules/next/dist/bin/next");
  const forwardArgs = process.argv.slice(2);
  const nextProc = spawn(process.execPath, [nextBin, "dev", ...forwardArgs], {
    stdio: "inherit",
    env: process.env,
  });

  timerId = setInterval(() => {
    void performDevSync(false);
  }, syncIntervalMs);

  const cleanup = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (timerId) clearInterval(timerId);
    if (!nextProc.killed) {
      nextProc.kill(signal);
    }
  };

  process.on("SIGINT", () => cleanup("SIGINT"));
  process.on("SIGTERM", () => cleanup("SIGTERM"));

  nextProc.on("exit", (code) => {
    shuttingDown = true;
    if (timerId) clearInterval(timerId);
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error("[auto-sync] Fatal error:", err);
  process.exit(1);
});
