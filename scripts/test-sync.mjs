import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import {
  REQUIRED_HEADERS,
  assertSafeRemoteUrl,
  createPinnedSafeLookup,
  fetchPublishedCsvRows,
  isPrivateOrReservedIp,
  normalizeImageSourceUrl,
  optimizePortraitToWebp,
  syncMemberPortraits,
  transformSheetRowsToMembers,
} from "./lib/sheets-sync.mjs";
import { writeSnapshotIfChanged } from "./sync-members.mjs";

function makeRow(overrides = {}) {
  const base = {
    slug: "jane-doe",
    fullName: "Jane Doe",
    designation: "Systems Lead",
    department: "Computer Science",
    profileImage: "",
    shortIntroduction: "Builds reliable web tools.",
    biography: "Works on open-source student tooling.",
    responsibilities: "Leads engineering reviews.",
    interests: "Distributed systems",
    linkedin: "https://linkedin.com/in/janedoe",
    github: "https://github.com/janedoe",
    instagram: "",
    portfolio: "https://janedoe.dev",
    email: "jane@example.edu",
    status: "Active",
    published: "TRUE",
    displayOrder: "1",
    ...overrides,
  };
  return REQUIRED_HEADERS.map((h) => base[h] ?? "");
}

async function createSampleJpegWithExif(r = 200, g = 59, b = 18) {
  return sharp({
    create: {
      width: 64,
      height: 80,
      channels: 3,
      background: { r, g, b },
    },
  })
    .withMetadata({
      exif: {
        IFD0: {
          Copyright: "Test EXIF Camera Tag",
        },
      },
    })
    .jpeg()
    .toBuffer();
}

test("adds, edits, publishes, unpublishes, and sorts members by displayOrder", () => {
  const initial = transformSheetRowsToMembers([
    REQUIRED_HEADERS,
    makeRow({ slug: "second-member", fullName: "Second Member", displayOrder: "20" }),
    makeRow({ slug: "first-member", fullName: "First Member", displayOrder: "5", status: "Alumni" }),
  ]);

  assert.equal(initial.length, 2);
  assert.equal(initial[0].slug, "first-member");
  assert.equal(initial[0].membershipStatus, "alumni");
  assert.equal("verified" in initial[0], false);
  assert.equal(initial[1].slug, "second-member");

  // Edit name, designation, biography and unpublish first-member
  const edited = transformSheetRowsToMembers([
    REQUIRED_HEADERS,
    makeRow({ slug: "first-member", fullName: "First Member", published: "FALSE" }),
    makeRow({
      slug: "second-member",
      fullName: "Updated Second Member",
      designation: "Architecture Lead",
      biography: "Updated biography paragraph.",
      displayOrder: "1",
    }),
  ]);

  assert.equal(edited.length, 1);
  assert.equal(edited[0].fullName, "Updated Second Member");
  assert.equal(edited[0].designation, "Architecture Lead");
  assert.equal(edited[0].biography.summary, "Updated biography paragraph.");
});

test("supports all Google Drive sharing link formats and rejects private/unsafe URLs", () => {
  assert.equal(
    normalizeImageSourceUrl("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing"),
    "https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUv"
  );
  assert.equal(
    normalizeImageSourceUrl("https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUv"),
    "https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUv"
  );
  assert.equal(
    normalizeImageSourceUrl("https://drive.google.com/uc?id=1AbCdEfGhIjKlMnOpQrStUv"),
    "https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUv"
  );

  assert.throws(() => assertSafeRemoteUrl("http://127.0.0.1/secret.jpg"), /unsafe local\/private/);
  assert.throws(() => assertSafeRemoteUrl("http://169.254.169.254/meta"), /unsafe local\/private/);
  assert.throws(() => assertSafeRemoteUrl("https://[::ffff:127.0.0.1]/x.jpg"), /unsafe local\/private/);
  assert.throws(() => assertSafeRemoteUrl("https://0x7f000001/x.jpg"), /unsafe local\/private/);
  assert.throws(() => assertSafeRemoteUrl("https://user:pass@example.com/a.jpg"), /Credentials/);
  assert.throws(() => assertSafeRemoteUrl("http://example.com/a.jpg"), /Only https:\/\/ URLs/);
  assert.equal(isPrivateOrReservedIp("100.64.0.1"), true);
  assert.equal(isPrivateOrReservedIp("fc00::1"), true);
  assert.equal(isPrivateOrReservedIp("fe80::1"), true);
  assert.equal(isPrivateOrReservedIp("8.8.8.8"), false);
});

test("binds DNS validation to socket lookup and rejects DNS rebinding to private IPs", async () => {
  // Rejects private IP returned by DNS alongside or instead of public IP
  const rebindLookup = createPinnedSafeLookup("image URL", (_host, _opts, cb) => {
    cb(null, [
      { address: "93.184.216.34", family: 4 },
      { address: "127.0.0.1", family: 4 },
    ]);
  });

  await assert.rejects(
    () =>
      new Promise((resolve, reject) =>
        rebindLookup("rebind.example", { all: false }, (err, address, family) =>
          err ? reject(err) : resolve({ address, family })
        )
      ),
    /Blocked DNS rebinding\/private IP "127\.0\.0\.1"/
  );

  // Pins verified public IP directly to socket connect callback
  const validLookup = createPinnedSafeLookup("image URL", (_host, _opts, cb) => {
    cb(null, [{ address: "93.184.216.34", family: 4 }]);
  });

  const pinned = await new Promise((resolve, reject) =>
    validLookup("cdn.example", { all: false }, (err, address, family) =>
      err ? reject(err) : resolve({ address, family })
    )
  );
  assert.deepEqual(pinned, { address: "93.184.216.34", family: 4 });
});

test("blocks path traversal, MIME spoofing, oversized chunked responses, and handles HTTP 429", async () => {
  const tmpPublic = fs.mkdtempSync(path.join(os.tmpdir(), "lead-sync-sec-"));
  const members = transformSheetRowsToMembers([
    REQUIRED_HEADERS,
    makeRow({ slug: "traversal-user", profileImage: "/../.env.local" }),
    makeRow({ slug: "spoof-mime", profileImage: "https://example.org/fake.jpg" }),
    makeRow({ slug: "huge-stream", profileImage: "https://example.org/huge.jpg" }),
    makeRow({ slug: "rate-limited", profileImage: "https://example.org/ratelimit.jpg" }),
  ]);

  const { warnings } = await syncMemberPortraits(members, {
    publicDir: tmpPublic,
    fetchImpl: async (url) => {
      if (url.includes("fake.jpg")) {
        return new Response(Buffer.from("<svg><script>alert(1)</script></svg>"), {
          status: 200,
          headers: { "content-type": "image/jpeg" },
        });
      }
      if (url.includes("huge.jpg")) {
        const stream = new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(6 * 1024 * 1024));
            controller.enqueue(new Uint8Array(6 * 1024 * 1024));
            controller.close();
          },
        });
        return new Response(stream, {
          status: 200,
          headers: { "content-type": "image/jpeg" },
        });
      }
      return new Response("Too Many Requests", {
        status: 429,
        headers: { "retry-after": "30" },
      });
    },
  });

  assert.equal(warnings.length, 4);
  assert.equal(members[0].profileImage, "");
  assert.equal(members[1].profileImage, "");
  assert.equal(members[2].profileImage, "");
  assert.equal(members[3].profileImage, "");
  fs.rmSync(tmpPublic, { recursive: true, force: true });
});

test("optimizes portraits to WebP, strips EXIF, caches hits, invalidates on change, and cleans deleted members", async () => {
  const tmpPublic = fs.mkdtempSync(path.join(os.tmpdir(), "lead-sync-webp-"));
  const jpegA = await createSampleJpegWithExif(200, 59, 18);
  const jpegB = await createSampleJpegWithExif(21, 21, 21);

  // Verify EXIF is stripped in WebP optimization
  const webpCheck = await optimizePortraitToWebp(jpegA);
  const meta = await sharp(webpCheck).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.exif, undefined);

  let fetchCalls = 0;
  let currentBytes = jpegA;
  const mockFetch = async () => {
    fetchCalls++;
    return new Response(currentBytes, {
      status: 200,
      headers: { "content-type": "image/jpeg" },
    });
  };

  // 1. Initial download & WebP optimization
  const m1 = transformSheetRowsToMembers([
    REQUIRED_HEADERS,
    makeRow({
      slug: "drive-member",
      profileImage: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view",
    }),
  ]);
  await syncMemberPortraits(m1, {
    publicDir: tmpPublic,
    fetchImpl: mockFetch,
    imageRefreshIntervalMs: 300_000,
    nowMs: 1000,
  });

  const firstWebpPath = m1[0].profileImage;
  assert.match(firstWebpPath, /^\/images\/synced\/drive-member-[a-f0-9]{8}\.webp$/);
  assert.equal(fetchCalls, 1);

  // 2. Subsequent sync within refresh window skips downloading completely
  const m2 = transformSheetRowsToMembers([
    REQUIRED_HEADERS,
    makeRow({
      slug: "drive-member",
      profileImage: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view",
    }),
  ]);
  await syncMemberPortraits(m2, {
    publicDir: tmpPublic,
    fetchImpl: mockFetch,
    imageRefreshIntervalMs: 300_000,
    nowMs: 61_000,
  });
  assert.equal(fetchCalls, 1);
  assert.equal(m2[0].profileImage, firstWebpPath);

  // 3. Periodic refresh detects replaced image bytes in Drive even without link change
  currentBytes = jpegB;
  const m3 = transformSheetRowsToMembers([
    REQUIRED_HEADERS,
    makeRow({
      slug: "drive-member",
      profileImage: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view",
    }),
  ]);
  await syncMemberPortraits(m3, {
    publicDir: tmpPublic,
    fetchImpl: mockFetch,
    imageRefreshIntervalMs: 300_000,
    nowMs: 400_000,
  });
  assert.equal(fetchCalls, 2);
  assert.notEqual(m3[0].profileImage, firstWebpPath);
  assert.equal(fs.existsSync(path.join(tmpPublic, firstWebpPath)), false);
  assert.equal(fs.existsSync(path.join(tmpPublic, m3[0].profileImage)), true);

  // 4. Conditional HTTP 304 Not Modified reuses cached WebP cleanly without warnings
  const { warnings: revalWarnings } = await syncMemberPortraits(
    transformSheetRowsToMembers([
      REQUIRED_HEADERS,
      makeRow({
        slug: "drive-member",
        profileImage: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view",
      }),
    ]),
    {
      publicDir: tmpPublic,
      fetchImpl: async () => new Response(null, { status: 304 }),
      imageRefreshIntervalMs: 300_000,
      nowMs: 800_000,
    }
  );
  assert.equal(revalWarnings.length, 0);

  // 5. Deleting member cleans obsolete cached WebP
  await syncMemberPortraits([], {
    publicDir: tmpPublic,
    fetchImpl: mockFetch,
    nowMs: 450_000,
  });
  assert.equal(fs.existsSync(path.join(tmpPublic, m3[0].profileImage)), false);

  fs.rmSync(tmpPublic, { recursive: true, force: true });
});

test("falls back safely on invalid image links, HTML responses, and preserves last valid snapshot on CSV errors", async () => {
  const tmpPublic = fs.mkdtempSync(path.join(os.tmpdir(), "lead-sync-fallback-"));
  const members = transformSheetRowsToMembers([
    REQUIRED_HEADERS,
    makeRow({
      slug: "broken-drive",
      profileImage: "https://drive.google.com/file/d/private123/view",
    }),
    makeRow({
      slug: "bad-url-member",
      profileImage: "not-a-valid-image-url",
    }),
  ]);

  const { warnings } = await syncMemberPortraits(members, {
    publicDir: tmpPublic,
    fetchImpl: async () =>
      new Response("<html>Sign in</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      }),
  });

  assert.equal(warnings.length, 2);
  assert.equal(members[0].profileImage, "");
  assert.equal(members[1].profileImage, "");

  fs.rmSync(tmpPublic, { recursive: true, force: true });

  // Preserves snapshot if unchanged and creates missing parent directories automatically
  const tmpData = fs.mkdtempSync(path.join(os.tmpdir(), "lead-sync-json-"));
  const jsonFile = path.join(tmpData, "nested", "src", "data", "members.json");
  const changed1 = writeSnapshotIfChanged(jsonFile, members);
  const changed2 = writeSnapshotIfChanged(jsonFile, members);
  assert.equal(changed1, true);
  assert.equal(changed2, false);
  assert.equal(fs.existsSync(jsonFile), true);
  fs.rmSync(tmpData, { recursive: true, force: true });

  await assert.rejects(
    () =>
      fetchPublishedCsvRows("https://docs.google.com/spreadsheets/d/abc/gviz/tq?tqx=out:csv&sheet=Members", async () => {
        throw new Error("ECONNREFUSED");
      }),
    /Network error fetching Google Sheets CSV/
  );
});

test("rejects duplicate slugs, reserved routes, and invalid social links", () => {
  assert.throws(
    () =>
      transformSheetRowsToMembers([
        REQUIRED_HEADERS,
        makeRow({ slug: "same-slug" }),
        makeRow({ slug: "same-slug", fullName: "Duplicate" }),
      ]),
    /Duplicate slug/
  );

  assert.throws(
    () => transformSheetRowsToMembers([REQUIRED_HEADERS, makeRow({ slug: "admin" })]),
    /reserved route/
  );

  assert.throws(
    () => transformSheetRowsToMembers([REQUIRED_HEADERS, makeRow({ github: "invalid-url" })]),
    /Invalid URL/
  );
});

test("supports spreadsheets both with and without a legacy verified column", () => {
  const withoutVerified = transformSheetRowsToMembers([
    REQUIRED_HEADERS,
    makeRow({ slug: "no-verified-col", fullName: "No Verified Column" }),
  ]);
  assert.equal(withoutVerified.length, 1);
  assert.equal(Object.hasOwn(withoutVerified[0], "verified"), false);

  const legacyHeaders = [
    ...REQUIRED_HEADERS.slice(0, 15),
    "verified",
    ...REQUIRED_HEADERS.slice(15),
  ];
  const legacyValues = [
    ...makeRow({ slug: "legacy-verified-col", fullName: "Legacy Verified Column" }).slice(0, 15),
    "TRUE",
    ...makeRow({ slug: "legacy-verified-col", fullName: "Legacy Verified Column" }).slice(15),
  ];
  const withLegacyVerified = transformSheetRowsToMembers([legacyHeaders, legacyValues]);
  assert.equal(withLegacyVerified.length, 1);
  assert.equal(withLegacyVerified[0].slug, "legacy-verified-col");
  assert.equal(Object.hasOwn(withLegacyVerified[0], "verified"), false);

  const templatePath = path.resolve(process.cwd(), "templates", "LEAD-Club-Member-Directory.csv");
  const templateLines = fs
    .readFileSync(templatePath, "utf8")
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(","));
  assert.equal(templateLines[0].includes("verified"), false);
  assert.equal(templateLines[0].length, REQUIRED_HEADERS.length);
});
