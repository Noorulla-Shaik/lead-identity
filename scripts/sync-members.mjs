import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  fetchPublishedCsvRows,
  loadEnvFiles,
  parseCsvRows,
  syncMemberPortraits,
  transformSheetRowsToMembers,
} from "./lib/sheets-sync.mjs";

export function writeSnapshotIfChanged(targetPath, members) {
  const nextJson = `${JSON.stringify(members, null, 2)}\n`;
  const prevJson = fs.existsSync(targetPath)
    ? fs.readFileSync(targetPath, "utf8")
    : null;

  if (prevJson === nextJson) {
    return false;
  }

  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tempPath = path.join(dir, `.members.tmp.${process.pid}.json`);
  fs.writeFileSync(tempPath, nextJson, "utf8");
  fs.renameSync(tempPath, targetPath);
  return true;
}

/**
 * Runs a single synchronization cycle from either a local CSV file or `GOOGLE_SHEETS_CSV_URL`.
 * Preserves existing `src/data/members.json` if any error occurs.
 */
export async function runMemberSync({
  isBuildHook = false,
  localCsvPath = null,
  forceImageRefresh = false,
  strictImages = false,
  quietIfUnchanged = false,
  cwd = process.cwd(),
} = {}) {
  loadEnvFiles(cwd);

  const outputDataPath = path.resolve(cwd, "src/data/members.json");
  const publicDir = path.resolve(cwd, "public");

  const csvUrl = process.env.GOOGLE_SHEETS_CSV_URL?.trim() || "";
  const requireSync =
    !isBuildHook ||
    Boolean(csvUrl) ||
    process.env.CI === "true" ||
    process.env.VERCEL === "1" ||
    process.env.REQUIRE_SHEETS_SYNC === "true" ||
    !fs.existsSync(outputDataPath);

  if (localCsvPath) {
    const resolvedCsv = path.resolve(cwd, localCsvPath);
    if (!fs.existsSync(resolvedCsv)) {
      throw new Error(`CSV file not found at "${resolvedCsv}".`);
    }
    const rows = parseCsvRows(fs.readFileSync(resolvedCsv, "utf8"));
    const members = transformSheetRowsToMembers(rows);
    const { warnings } = await syncMemberPortraits(members, {
      publicDir,
      forceRefresh: forceImageRefresh,
      strictImages,
    });
    const changed = writeSnapshotIfChanged(outputDataPath, members);
    return { skipped: false, changed, count: members.length, warnings };
  }

  if (!csvUrl) {
    if (!requireSync) {
      if (!quietIfUnchanged) {
        console.warn(
          "[sync-members] GOOGLE_SHEETS_CSV_URL is not configured locally. Keeping existing local snapshot."
        );
      }
      return { skipped: true, changed: false, count: 0, warnings: [] };
    }

    throw new Error(
      [
        "Missing GOOGLE_SHEETS_CSV_URL environment variable.",
        "Configure GOOGLE_SHEETS_CSV_URL in .env.local.",
        "Example: https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/gviz/tq?tqx=out:csv&sheet=Members",
      ].join("\n")
    );
  }

  const rows = await fetchPublishedCsvRows(csvUrl);
  const members = transformSheetRowsToMembers(rows);
  const { warnings } = await syncMemberPortraits(members, {
    publicDir,
    forceRefresh: forceImageRefresh,
    strictImages,
  });

  const changed = writeSnapshotIfChanged(outputDataPath, members);
  return { skipped: false, changed, count: members.length, warnings };
}

// Run as CLI if executed directly
const isDirectCli =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectCli) {
  const args = process.argv.slice(2);
  const isBuildHook = args.includes("--build");
  const forceImageRefresh = args.includes("--refresh-images");
  const strictImages = args.includes("--strict-images");
  const csvFlag = args.find((a) => a.startsWith("--csv="));
  const localCsvPath = csvFlag ? csvFlag.slice("--csv=".length) : null;

  runMemberSync({
    isBuildHook,
    localCsvPath,
    forceImageRefresh,
    strictImages,
  })
    .then((result) => {
      if (!result.skipped) {
        const verb = result.changed ? "Synchronized" : "Verified (no changes):";
        console.log(
          `[sync-members] ${verb} ${result.count} published member profile(s) in src/data/members.json.`
        );
      }
    })
    .catch((error) => {
      console.error("\n[sync-members] ERROR:", error.message || error);
      process.exit(1);
    });
}
