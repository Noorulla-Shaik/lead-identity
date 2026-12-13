import crypto from "node:crypto";
import dns from "node:dns";
import fs from "node:fs";
import https from "node:https";
import net from "node:net";
import path from "node:path";
import { Readable } from "node:stream";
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

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB safety limit
const MAX_CSV_BYTES = 5 * 1024 * 1024; // 5 MB CSV safety limit
const MAX_REDIRECTS = 5;
const NETWORK_TIMEOUT_MS = 15000;

export { SLUG_REGEX };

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

function ipv4ToInt(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function isPrivateOrReservedIpv4(ip) {
  const num = ipv4ToInt(ip);
  if (num === null) return true;
  const first = (num >>> 24) & 0xff;
  const second = (num >>> 16) & 0xff;

  if (first === 0) return true; // 0.0.0.0/8
  if (first === 10) return true; // 10.0.0.0/8
  if (first === 100 && second >= 64 && second <= 127) return true; // 100.64.0.0/10 CGNAT
  if (first === 127) return true; // 127.0.0.0/8 loopback
  if (first === 169 && second === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (first === 172 && second >= 16 && second <= 31) return true; // 172.16.0.0/12
  if (first === 192 && second === 0 && ((num >>> 8) & 0xff) === 0) return true; // 192.0.0.0/24
  if (first === 192 && second === 168) return true; // 192.168.0.0/16
  if (first === 198 && (second === 18 || second === 19)) return true; // 198.18.0.0/15
  if (first >= 224) return true; // Multicast & reserved 224.0.0.0/4+
  return false;
}

export function isPrivateOrReservedIp(ip) {
  const clean = String(ip ?? "").replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  const ipVersion = net.isIP(clean);
  if (ipVersion === 4) {
    return isPrivateOrReservedIpv4(clean);
  }
  if (ipVersion === 6) {
    if (clean === "::" || clean === "::1") return true;
    // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
    if (clean.startsWith("::ffff:")) {
      const tail = clean.slice("::ffff:".length);
      if (net.isIPv4(tail)) return isPrivateOrReservedIpv4(tail);
      const hexParts = tail.split(":");
      if (hexParts.length === 2) {
        const hi = parseInt(hexParts[0], 16);
        const lo = parseInt(hexParts[1], 16);
        if (Number.isFinite(hi) && Number.isFinite(lo)) {
          return isPrivateOrReservedIpv4(`${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`);
        }
      }
      return true;
    }
    const firstHextet = parseInt(clean.split(":")[0] || "0", 16);
    if ((firstHextet & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA
    if ((firstHextet & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((firstHextet & 0xff00) === 0xff00) return true; // ff00::/8 multicast
    return false;
  }
  return false;
}

function isPrivateOrLocalHostname(hostname) {
  const lower = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  if (net.isIP(lower)) {
    return isPrivateOrReservedIp(lower);
  }
  // Reject non-canonical single-integer or octal/hex IPv4 forms (e.g. 2130706433, 0x7f000001, 0177.0.0.1)
  if (/^(?:0x[0-9a-f]+|0[0-7]+|\d+)$/i.test(lower)) {
    return true;
  }
  if (/^(?:0[0-7]+|0x[0-9a-f]+|\d+)(?:\.(?:0[0-7]+|0x[0-9a-f]+|\d+)){3}$/i.test(lower)) {
    return true;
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

  if (parsed.username || parsed.password) {
    throw new Error(`Credentials in ${label} are not permitted.`);
  }

  if (isPrivateOrLocalHostname(parsed.hostname)) {
    throw new Error(
      `Blocked unsafe local/private ${label} host "${parsed.hostname}".`
    );
  }

  if (parsed.protocol !== "https:") {
    throw new Error(`Insecure ${label} protocol "${parsed.protocol}". Only https:// URLs are allowed.`);
  }

  return parsed;
}

/**
 * Creates a Node socket lookup callback bound directly to TCP connection establishment,
 * blocking DNS rebinding / TOCTOU attacks by validating every resolved IP before `connect()`.
 */
export function createPinnedSafeLookup(label = "URL", resolveFn = dns.lookup) {
  return (hostname, options, callback) => {
    if (typeof options === "function") {
      callback = options;
      options = {};
    }
    const opts = options || {};
    const cleanHost = String(hostname ?? "").replace(/^\[|\]$/g, "");

    const validateAndReply = (entries) => {
      if (!entries || entries.length === 0) {
        return callback(new Error(`No DNS addresses resolved for ${label} host "${cleanHost}".`));
      }
      for (const entry of entries) {
        if (isPrivateOrReservedIp(entry.address)) {
          return callback(
            new Error(
              `Blocked DNS rebinding/private IP "${entry.address}" resolved for ${label} host "${cleanHost}".`
            )
          );
        }
      }
      if (opts.all) {
        return callback(null, entries);
      }
      const first = entries[0];
      return callback(
        null,
        first.address,
        first.family || (net.isIPv6(first.address) ? 6 : 4)
      );
    };

    if (net.isIP(cleanHost)) {
      const fam = net.isIPv6(cleanHost) ? 6 : 4;
      return validateAndReply([{ address: cleanHost, family: fam }]);
    }

    resolveFn(cleanHost, { ...opts, all: true, verbatim: true }, (err, addresses) => {
      if (err) {
        return callback(
          new Error(`DNS resolution failed for ${label} host "${cleanHost}": ${err.message}`)
        );
      }
      const normalized = Array.isArray(addresses)
        ? addresses
        : addresses
          ? [{ address: addresses, family: net.isIPv6(addresses) ? 6 : 4 }]
          : [];
      return validateAndReply(normalized);
    });
  };
}

/**
 * Performs an HTTPS request using socket-bound DNS validation (`lookup`) so the
 * connected TCP peer IP is guaranteed to match the validated public IP.
 */
function safeHttpsRequest(urlString, { headers = {}, signal, label = "URL" } = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlString);
    const req = https.request(
      parsed,
      {
        method: "GET",
        headers,
        lookup: createPinnedSafeLookup(label),
        signal,
      },
      (res) => {
        const status = res.statusCode ?? 500;
        const responseHeaders = new Headers();
        for (const [k, v] of Object.entries(res.headers)) {
          if (Array.isArray(v)) {
            for (const item of v) responseHeaders.append(k, item);
          } else if (v !== undefined) {
            responseHeaders.set(k, String(v));
          }
        }
        const body =
          status === 204 || status === 304 ? null : Readable.toWeb(res);
        resolve({
          status,
          ok: status >= 200 && status < 300,
          headers: responseHeaders,
          body,
        });
      }
    );

    req.on("error", (err) => {
      reject(err);
    });
    req.end();
  });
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

async function readResponseBytesWithLimit(response, maxBytes, label = "Response") {
  if (!response.body || typeof response.body.getReader !== "function") {
    const buf = Buffer.from(await response.arrayBuffer());
    if (buf.length > maxBytes) {
      throw new Error(`${label} exceeds ${Math.round(maxBytes / (1024 * 1024))} MB limit`);
    }
    return buf;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(`${label} exceeds ${Math.round(maxBytes / (1024 * 1024))} MB limit`);
      }
      chunks.push(Buffer.from(value));
    }
  }

  return Buffer.concat(chunks, total);
}

/**
 * Fetches a remote URL while validating each redirect target, socket-bound DNS resolution, size, and timeout.
 */
async function fetchWithSafeRedirects(
  initialUrl,
  { fetchImpl = fetch, headers = {}, label = "image URL", timeoutMs = NETWORK_TIMEOUT_MS } = {}
) {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    assertSafeRemoteUrl(currentUrl, label);

    const requestOptions = {
      redirect: "manual",
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    };

    const response =
      fetchImpl === fetch
        ? await safeHttpsRequest(currentUrl, {
            headers,
            signal: requestOptions.signal,
            label,
          })
        : await fetchImpl(currentUrl, requestOptions);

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
      const normalizedLocal = path.posix.normalize(rawSrc);
      const resolvedPublic = path.resolve(publicDir);
      const resolvedLocal = path.resolve(resolvedPublic, `.${normalizedLocal}`);
      if (
        !normalizedLocal.startsWith("/images/") ||
        normalizedLocal.includes("..") ||
        !resolvedLocal.startsWith(resolvedPublic + path.sep) ||
        !fs.existsSync(resolvedLocal)
      ) {
        const msg = `Member "${member.slug}" references missing or invalid local photograph "${rawSrc}".`;
        if (strictImages) throw new Error(msg);
        warnings.push(msg);
        member.profileImage = "";
      } else {
        member.profileImage = normalizedLocal;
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

      if (response.status === 429) {
        const retryAfter = response.headers.get("retry-after");
        throw new Error(
          `Rate limited (HTTP 429)${retryAfter ? ` — retry after ${retryAfter}s` : ""}`
        );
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

      const rawBuffer = await readResponseBytesWithLimit(
        response,
        MAX_IMAGE_BYTES,
        "Downloaded image"
      );
      if (rawBuffer.length === 0) {
        throw new Error("Downloaded empty image buffer");
      }

      // Verify actual decoded image header matches a supported raster format before caching
      const imgMeta = await sharp(rawBuffer, { limitInputPixels: 40_000_000 }).metadata();
      if (
        !imgMeta.format ||
        !["jpeg", "png", "webp", "gif", "tiff", "avif", "heif"].includes(imgMeta.format)
      ) {
        throw new Error(`Decoded image format "${imgMeta.format || "unknown"}" is not permitted.`);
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

  if (parsed.protocol !== "https:") {
    throw new Error(`Unsupported GOOGLE_SHEETS_CSV_URL protocol "${parsed.protocol}". Expected https:.`);
  }

  let res;
  try {
    res = await fetchWithSafeRedirects(parsed.toString(), {
      fetchImpl,
      headers: {
        Accept: "text/csv,text/plain;q=0.9,*/*;q=0.1",
      },
      label: "GOOGLE_SHEETS_CSV_URL",
      timeoutMs: 20000,
    });
  } catch (err) {
    throw new Error(
      `Network error fetching Google Sheets CSV (${parsed.origin}${parsed.pathname}): ${err.message}`
    );
  }

  if (res.status === 401 || res.status === 403) {
    throw new Error(
      `Access denied (HTTP ${res.status}) fetching Google Sheets CSV. Ensure the worksheet is published to the web or shared with Viewer access.`
    );
  }

  if (res.status === 429) {
    const retryAfter = res.headers.get("retry-after");
    throw new Error(
      `Rate limited by Google Sheets (HTTP 429)${retryAfter ? ` — retry after ${retryAfter}s` : ""}. Preserving previous dataset.`
    );
  }

  if (res.status === 404) {
    throw new Error(
      `Google Sheet or worksheet not found (HTTP 404). Check the Spreadsheet ID and worksheet name.`
    );
  }

  if (!res.ok) {
    const errBuf = await readResponseBytesWithLimit(res, 16 * 1024, "CSV error response").catch(
      () => Buffer.alloc(0)
    );
    throw new Error(`Google Sheets CSV fetch failed (HTTP ${res.status}): ${errBuf.toString("utf8").slice(0, 300)}`);
  }

  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  const csvBuf = await readResponseBytesWithLimit(res, MAX_CSV_BYTES, "Google Sheets CSV");
  const text = csvBuf.toString("utf8");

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
