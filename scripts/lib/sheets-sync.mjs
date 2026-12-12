import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

export const REQUIRED_HEADERS = [
  "slug",
  "fullName",
  "designation",
  "department",
  "profileImage",
  "shortIntroduction",
  "biography",
  "responsibilities",
  "interests",
  "linkedin",
  "github",
  "instagram",
  "portfolio",
  "email",
  "status",
  "published",
  "displayOrder",
];

export const RESERVED_ROUTE_SLUGS = new Set([
  "404",
  "500",
  "not-found",
  "api",
  "admin",
  "login",
  "auth",
  "members",
  "member",
  "team",
  "teams",
  "directory",
  "about",
  "contact",
  "privacy",
  "terms",
  "sitemap",
  "sitemap.xml",
  "robots",
  "robots.txt",
  "favicon.ico",
  "_next",
  "images",
  "brand",
  "og",
]);

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB safety limit
const MAX_REDIRECTS = 5;
const NETWORK_TIMEOUT_MS = 15000;

const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "image/tiff",
]);

/**
 * Loads `.env` and `.env.local` into `process.env` without overwriting existing OS env vars.
 */
export function loadEnvFiles(cwd = process.cwd()) {
  for (const fileName of [".env", ".env.local"]) {
    const filePath = path.join(cwd, fileName);
    if (!fs.existsSync(filePath)) continue;

    const raw = fs.readFileSync(filePath, "utf8");
    const lines = raw.split(/\r?\n/);

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed || trimmed.startsWith("#")) continue;

      const eqIndex = trimmed.indexOf("=");
      if (eqIndex <= 0) continue;

      const key = trimmed.slice(0, eqIndex).trim();
      let val = trimmed.slice(eqIndex + 1).trim();

      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }

      if (process.env[key] === undefined) {
        process.env[key] = val.replace(/\\n/g, "\n");
      }
    }
  }
}

export function parseBooleanCell(rawValue, fieldName, rowContext) {
  const val = String(rawValue ?? "").trim().toLowerCase();
  if (val === "" || val === "false" || val === "0" || val === "no") return false;
  if (val === "true" || val === "1" || val === "yes") return true;
  throw new Error(
    `${rowContext}: Invalid boolean value "${rawValue}" in column "${fieldName}". Expected TRUE or FALSE.`
  );
}

export function normalizeStatusCell(rawValue, rowContext) {
  const val = String(rawValue ?? "").trim().toLowerCase();
  if (val === "active") return "active";
  if (val === "alumni") return "alumni";
  if (val === "faculty") return "faculty";
  throw new Error(
    `${rowContext}: Invalid status "${rawValue}". Allowed values: Active, Alumni, Faculty.`
  );
}

export function validateExternalUrl(rawValue, fieldName, rowContext) {
  const val = String(rawValue ?? "").trim();
  if (!val) return null;

  let parsed;
  try {
    parsed = new URL(val);
  } catch {
    throw new Error(
      `${rowContext}: Invalid URL "${val}" in column "${fieldName}". Include https://.`
    );
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(
      `${rowContext}: Unsupported URL protocol "${parsed.protocol}" in column "${fieldName}". Only http(s) URLs are allowed.`
    );
  }
  return parsed;
}

function formatChannelHandle(platform, urlObj) {
  const cleanPath = urlObj.pathname.replace(/^\/+|\/+$/g, "");
  if (platform === "linkedin") {
    return cleanPath || urlObj.hostname.replace(/^www\./, "");
  }
  if (platform === "github" || platform === "instagram") {
    const first = cleanPath.split("/")[0];
    return first ? `@${first.replace(/^@/, "")}` : urlObj.hostname.replace(/^www\./, "");
  }
  return urlObj.hostname.replace(/^www\./, "");
}

function isPrivateOrLocalHostname(hostname) {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower === "[::1]" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  if (/^127\./.test(lower) || /^10\./.test(lower) || /^192\.168\./.test(lower)) {
    return true;
  }
  if (/^169\.254\./.test(lower)) {
    return true;
  }
  const match172 = lower.match(/^172\.(\d+)\./);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function assertSafeRemoteUrl(urlString, label = "URL") {
  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    throw new Error(`Invalid ${label} "${urlString}".`);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported ${label} protocol "${parsed.protocol}".`);
  }

  if (isPrivateOrLocalHostname(parsed.hostname)) {
    throw new Error(
      `Blocked unsafe local/private ${label} host "${parsed.hostname}".`
    );
  }

  return parsed;
}

/**
 * Extracts a Google Drive file ID from `/file/d/ID/view`, `/open?id=ID`, or `/uc?id=ID`.
 */
export function extractGoogleDriveFileId(urlObj) {
  if (urlObj.hostname !== "drive.google.com" && urlObj.hostname !== "docs.google.com") {
    return null;
  }
  const fileMatch = urlObj.pathname.match(/\/file\/d\/([^/]+)/);
  if (fileMatch?.[1]) return fileMatch[1];
  const idParam = urlObj.searchParams.get("id");
  if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) return idParam;
  return null;
}

/**
 * Converts Google Drive sharing links to direct download URLs when applicable.
 */
export function normalizeImageSourceUrl(rawUrl) {
  const val = String(rawUrl ?? "").trim();
  if (!val) return "";
  if (val.startsWith("/")) return val;

  const parsed = assertSafeRemoteUrl(val, "profileImage");

  if (parsed.hostname === "drive.google.com" || parsed.hostname === "docs.google.com") {
    const fileId = extractGoogleDriveFileId(parsed);
    if (!fileId) {
      throw new Error(
        `Unrecognized Google Drive URL "${val}". Use /file/d/<FILE_ID>/view, /open?id=<FILE_ID>, or /uc?id=<FILE_ID>.`
      );
    }
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
  }

  return parsed.toString();
}

/**
 * Parses CSV text cleanly (handles quoted commas, escaped quotes, and CRLF/LF).
 */
export function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

/**
 * Transforms raw 2D spreadsheet rows (`rows[0]` = header row) into sanitized,
 * validated, sorted, published-only `MemberRecord[]`.
 */
export function transformSheetRowsToMembers(rawRows) {
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    throw new Error("Published CSV worksheet is empty. Expected header row in row 1.");
  }

  const headerRow = rawRows[0].map((h) => String(h ?? "").trim());
  const headerMap = new Map();
  for (const [idx, name] of headerRow.entries()) {
    if (name) {
      headerMap.set(name.toLowerCase(), idx);
    }
  }

  const missingHeaders = REQUIRED_HEADERS.filter(
    (req) => !headerMap.has(req.toLowerCase())
  );
  if (missingHeaders.length > 0) {
    throw new Error(
      `Missing required worksheet column(s): ${missingHeaders.join(", ")}. Expected headers: ${REQUIRED_HEADERS.join(", ")}`
    );
  }

  const getCell = (row, colName) => {
    const idx = headerMap.get(colName.toLowerCase());
    return idx === undefined ? "" : String(row[idx] ?? "").trim();
  };

  const seenSlugs = new Set();
  const staged = [];

  for (let r = 1; r < rawRows.length; r++) {
    const row = rawRows[r] || [];
    const isEmptyRow = row.every((cell) => String(cell ?? "").trim() === "");
    if (isEmptyRow) continue;

    const rowNumber = r + 1;
    const rowContext = `Row ${rowNumber}`;

    const slug = getCell(row, "slug");
    const fullName = getCell(row, "fullName");
    const published = parseBooleanCell(getCell(row, "published"), "published", rowContext);

    if (slug) {
      if (!SLUG_REGEX.test(slug)) {
        throw new Error(
          `${rowContext}: Invalid slug "${slug}". Must be lowercase kebab-case (e.g. "shaik-noorulla").`
        );
      }
      if (RESERVED_ROUTE_SLUGS.has(slug)) {
        throw new Error(
          `${rowContext}: Slug "${slug}" collides with a reserved route name.`
        );
      }
      if (seenSlugs.has(slug)) {
        throw new Error(`${rowContext}: Duplicate slug "${slug}" detected.`);
      }
      seenSlugs.add(slug);
    }

    if (!published) {
      continue;
    }

    if (!slug) {
      throw new Error(`${rowContext} (${fullName || "unnamed"}): Published row is missing "slug".`);
    }

    const designation = getCell(row, "designation");
    const department = getCell(row, "department");
    const rawProfileImage = getCell(row, "profileImage");
    const shortIntroduction = getCell(row, "shortIntroduction");
    const biographySummary = getCell(row, "biography");
    const responsibilities = getCell(row, "responsibilities");
    const interests = getCell(row, "interests");

    if (!fullName) {
      throw new Error(`${rowContext} (${slug}): Missing required "fullName".`);
    }
    if (!designation) {
      throw new Error(`${rowContext} (${slug}): Missing required "designation".`);
    }
    if (!shortIntroduction) {
      throw new Error(`${rowContext} (${slug}): Missing required "shortIntroduction".`);
    }
    if (!biographySummary) {
      throw new Error(`${rowContext} (${slug}): Missing required "biography".`);
    }

    const membershipStatus = normalizeStatusCell(
      getCell(row, "status") || "Active",
      rowContext
    );

    const rawOrder = getCell(row, "displayOrder");
    let displayOrder = 999999;
    if (rawOrder !== "") {
      const parsedOrder = Number(rawOrder);
      if (!Number.isFinite(parsedOrder)) {
        throw new Error(
          `${rowContext} (${slug}): Invalid displayOrder "${rawOrder}". Expected a number.`
        );
      }
      displayOrder = parsedOrder;
    }

    const socialLinks = {};
    for (const platform of ["linkedin", "github", "instagram", "portfolio"]) {
      const parsedUrl = validateExternalUrl(
        getCell(row, platform),
        platform,
        `${rowContext} (${slug})`
      );
      if (parsedUrl) {
        socialLinks[platform] = {
          url: parsedUrl.toString(),
          username: formatChannelHandle(platform, parsedUrl),
        };
      }
    }

    const email = getCell(row, "email");
    if (email) {
      if (!EMAIL_REGEX.test(email)) {
        throw new Error(
          `${rowContext} (${slug}): Invalid email address "${email}".`
        );
      }
      socialLinks.email = email;
    }

    // Validate image syntax softly: invalid image strings log warnings at portrait sync
    const record = {
      slug,
      fullName,
      designation,
      ...(department ? { department } : {}),
      profileImage: rawProfileImage,
      shortIntroduction,
      biography: {
        summary: biographySummary,
        ...(responsibilities ? { roleInClub: responsibilities } : {}),
      },
      ...(interests ? { interests } : {}),
      membershipStatus,
      displayOrder,
      ...(Object.keys(socialLinks).length > 0 ? { socialLinks } : {}),
    };

    if (/\bdemonstration\b/i.test(`${designation} ${shortIntroduction} ${biographySummary}`)) {
      record.isDemo = true;
    }

    staged.push({ record, rowOrder: rowNumber });
  }

  staged.sort((a, b) => {
    if (a.record.displayOrder !== b.record.displayOrder) {
      return a.record.displayOrder - b.record.displayOrder;
    }
    return a.rowOrder - b.rowOrder;
  });

  return staged.map((item) => item.record);
}

/**
 * Fetches a remote URL while validating each redirect target, content size, and timeout.
 */
async function fetchWithSafeRedirects(
  initialUrl,
  { fetchImpl = fetch, headers = {} } = {}
) {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    assertSafeRemoteUrl(currentUrl, "image URL");

    const response = await fetchImpl(currentUrl, {
      redirect: "manual",
      headers,
      signal: AbortSignal.timeout(NETWORK_TIMEOUT_MS),
    });

    if (response.status >= 300 && response.status < 400 && response.status !== 304) {
      const location = response.headers.get("location");
      if (!location) {
        throw new Error(`Redirect response HTTP ${response.status} missing Location header.`);
      }
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }

    return response;
  }

  throw new Error(`Exceeded maximum redirect limit (${MAX_REDIRECTS}).`);
}

/**
 * Strips EXIF metadata, preserves orientation & aspect ratio, and optimizes to WebP.
 */
export async function optimizePortraitToWebp(rawBuffer) {
  const optimized = await sharp(rawBuffer, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize({
      width: 1200,
      height: 1500,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 84, effort: 4 })
    .toBuffer();

  return optimized;
}

function readCacheManifest(manifestPath) {
  if (!fs.existsSync(manifestPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch {
    return {};
  }
}

/**
 * Resolves local photos, caches/optimizes remote HTTPS & Google Drive photos into
 * `public/images/synced/<slug>-<hash8>.webp` with EXIF removal and content-based invalidation.
 */
export async function syncMemberPortraits(
  members,
  {
    publicDir = path.resolve(process.cwd(), "public"),
    fetchImpl = fetch,
    imageRefreshIntervalMs = Number(process.env.IMAGE_REFRESH_INTERVAL_SECONDS || 60) * 1000,
    forceRefresh = false,
    strictImages = false,
    nowMs = Date.now(),
  } = {}
) {
  const syncedDir = path.join(publicDir, "images", "synced");
  const manifestPath = path.join(syncedDir, ".cache-manifest.json");
  const prevManifest = readCacheManifest(manifestPath);
  const nextManifest = {};
  const expectedFiles = new Set([".cache-manifest.json"]);
  const warnings = [];

  for (const member of members) {
    const rawSrc = member.profileImage?.trim() || "";
    if (!rawSrc) {
      member.profileImage = "";
      continue;
    }

    if (rawSrc.startsWith("/")) {
      const localPath = path.join(publicDir, rawSrc);
      if (!fs.existsSync(localPath)) {
        const msg = `Member "${member.slug}" references missing local photograph "${rawSrc}".`;
        if (strictImages) throw new Error(msg);
        warnings.push(msg);
        member.profileImage = "";
      }
      continue;
    }

    let normalizedUrl;
    try {
      normalizedUrl = normalizeImageSourceUrl(rawSrc);
    } catch (err) {
      if (strictImages) throw err;
      warnings.push(`Invalid portrait URL for "${member.slug}": ${err.message}`);
      member.profileImage = "";
      continue;
    }

    const cachedEntry = prevManifest[member.slug];
    const cachedDiskPath =
      cachedEntry?.fileName ? path.join(syncedDir, cachedEntry.fileName) : "";
    const hasValidCache = Boolean(
      cachedEntry &&
        cachedEntry.sourceUrl === normalizedUrl &&
        cachedDiskPath &&
        fs.existsSync(cachedDiskPath)
    );

    const refreshDue =
      forceRefresh ||
      !hasValidCache ||
      nowMs - (cachedEntry.lastFetchedAt || 0) >= imageRefreshIntervalMs;

    if (hasValidCache && !refreshDue) {
      member.profileImage = `/images/synced/${cachedEntry.fileName}`;
      nextManifest[member.slug] = cachedEntry;
      expectedFiles.add(cachedEntry.fileName);
      continue;
    }

    try {
      const headers = {};
      if (hasValidCache && cachedEntry.etag) {
        headers["If-None-Match"] = cachedEntry.etag;
      }
      if (hasValidCache && cachedEntry.lastModified) {
        headers["If-Modified-Since"] = cachedEntry.lastModified;
      }

      const response = await fetchWithSafeRedirects(normalizedUrl, {
        fetchImpl,
        headers,
      });

      if (response.status === 304 && hasValidCache) {
        member.profileImage = `/images/synced/${cachedEntry.fileName}`;
        nextManifest[member.slug] = {
          ...cachedEntry,
          lastFetchedAt: nowMs,
        };
        expectedFiles.add(cachedEntry.fileName);
        continue;
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const contentLength = Number(response.headers.get("content-length") || "0");
      if (contentLength > MAX_IMAGE_BYTES) {
        throw new Error(`Image exceeds ${MAX_IMAGE_BYTES / (1024 * 1024)} MB limit`);
      }

      const contentType = (response.headers.get("content-type") || "")
        .split(";")[0]
        .trim()
        .toLowerCase();

      if (!SUPPORTED_IMAGE_MIME_TYPES.has(contentType)) {
        const driveHint = normalizedUrl.includes("drive.google.com")
          ? " Ensure the Google Drive file is shared as 'Anyone with the link can view'."
          : "";
        throw new Error(
          `Unsupported content-type "${contentType || "unknown"}".${driveHint}`
        );
      }

      const rawBuffer = Buffer.from(await response.arrayBuffer());
      if (rawBuffer.length === 0) {
        throw new Error("Downloaded empty image buffer");
      }
      if (rawBuffer.length > MAX_IMAGE_BYTES) {
        throw new Error(`Downloaded image exceeds ${MAX_IMAGE_BYTES / (1024 * 1024)} MB limit`);
      }

      const rawHash = crypto.createHash("sha256").update(rawBuffer).digest("hex");

      if (hasValidCache && cachedEntry.rawSha256 === rawHash) {
        member.profileImage = `/images/synced/${cachedEntry.fileName}`;
        nextManifest[member.slug] = {
          ...cachedEntry,
          etag: response.headers.get("etag") || cachedEntry.etag || "",
          lastModified: response.headers.get("last-modified") || cachedEntry.lastModified || "",
          lastFetchedAt: nowMs,
        };
        expectedFiles.add(cachedEntry.fileName);
        continue;
      }

      // Optimize into WebP & remove EXIF metadata
      const webpBuffer = await optimizePortraitToWebp(rawBuffer);
      const webpHash8 = crypto
        .createHash("sha256")
        .update(webpBuffer)
        .digest("hex")
        .slice(0, 8);
      const fileName = `${member.slug}-${webpHash8}.webp`;

      fs.mkdirSync(syncedDir, { recursive: true });
      fs.writeFileSync(path.join(syncedDir, fileName), webpBuffer);

      member.profileImage = `/images/synced/${fileName}`;
      nextManifest[member.slug] = {
        sourceUrl: normalizedUrl,
        fileName,
        rawSha256: rawHash,
        etag: response.headers.get("etag") || "",
        lastModified: response.headers.get("last-modified") || "",
        lastFetchedAt: nowMs,
      };
      expectedFiles.add(fileName);
    } catch (err) {
      const msg = `Portrait fetch failed for "${member.slug}" (${rawSrc}): ${err.message}`;
      if (strictImages) throw new Error(msg);
      warnings.push(msg);

      if (hasValidCache) {
        // Retain last valid image if periodic refresh fails temporarily
        member.profileImage = `/images/synced/${cachedEntry.fileName}`;
        nextManifest[member.slug] = cachedEntry;
        expectedFiles.add(cachedEntry.fileName);
      } else {
        member.profileImage = "";
      }
    }
  }

  // Write updated manifest & remove obsolete cached photographs
  if (fs.existsSync(syncedDir) || Object.keys(nextManifest).length > 0) {
    fs.mkdirSync(syncedDir, { recursive: true });
    fs.writeFileSync(
      manifestPath,
      `${JSON.stringify(nextManifest, null, 2)}\n`,
      "utf8"
    );
    for (const entry of fs.readdirSync(syncedDir)) {
      if (!expectedFiles.has(entry)) {
        fs.unlinkSync(path.join(syncedDir, entry));
      }
    }
  }

  for (const w of warnings) {
    console.warn(`[sync-members] WARNING: ${w}`);
  }

  return { members, warnings };
}

/**
 * Fetches and parses rows from a published Google Sheets CSV URL.
 */
export async function fetchPublishedCsvRows(csvUrl, fetchImpl = fetch) {
  let parsed;
  try {
    parsed = new URL(csvUrl);
  } catch {
    throw new Error(`Invalid GOOGLE_SHEETS_CSV_URL "${csvUrl}". Expected a valid https:// URL.`);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported GOOGLE_SHEETS_CSV_URL protocol "${parsed.protocol}".`);
  }

  let res;
  try {
    res = await fetchImpl(parsed.toString(), {
      redirect: "follow",
      headers: {
        Accept: "text/csv,text/plain;q=0.9,*/*;q=0.1",
      },
      signal: AbortSignal.timeout(20000),
    });
  } catch (err) {
    throw new Error(
      `Network error fetching Google Sheets CSV (${parsed.toString()}): ${err.message}`
    );
  }

  if (res.status === 401 || res.status === 403) {
    throw new Error(
      `Access denied (HTTP ${res.status}) fetching Google Sheets CSV. Ensure the worksheet is published to the web or shared with Viewer access.`
    );
  }

  if (res.status === 404) {
    throw new Error(
      `Google Sheet or worksheet not found (HTTP 404) at ${parsed.toString()}. Check the Spreadsheet ID and worksheet name.`
    );
  }

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google Sheets CSV fetch failed (HTTP ${res.status}): ${body.slice(0, 300)}`);
  }

  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  const text = await res.text();

  if (
    contentType.includes("text/html") ||
    /^\s*<!doctype html|^\s*<html/i.test(text)
  ) {
    throw new Error(
      [
        "Google Sheets returned an HTML login/error page instead of CSV data.",
        "Ensure the worksheet is published to the web (File → Share → Publish to web → Members → CSV) or shared with 'Anyone with the link → Viewer'.",
      ].join(" ")
    );
  }

  return parseCsvRows(text);
}
