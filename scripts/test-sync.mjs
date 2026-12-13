import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import {
  REQUIRED_HEADERS,
  assertSafeRemoteUrl,
  createPinnedSafeLookup,
  fetchOptimizedPortrait,
  fetchPublishedCsvRows,
  isPrivateOrReservedIp,
  isValidLocalPortraitPath,
  normalizeImageSourceUrl,
  optimizePortraitToWebp,
  parseCsvRows,
  transformSheetRowsToRuntimeData,
} from "../src/lib/sheets-core.mjs";

function toCsvText(rows) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const val = String(cell ?? "");
          return /[,"\r\n]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;
        })
        .join(",")
    )
    .join("\n");
}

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
    email: "jane@example.invalid",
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

test("adds, edits, publishes, unpublishes, deletes, and invalidates portrait hashes cleanly", () => {
  const step1 = transformSheetRowsToRuntimeData([
    REQUIRED_HEADERS,
    makeRow({
      slug: "second-member",
      fullName: "Second Member",
      displayOrder: "20",
      profileImage: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view",
    }),
    makeRow({
      slug: "first-member",
      fullName: "First Member",
      displayOrder: "5",
      status: "Alumni",
    }),
  ]);

  assert.equal(step1.members.length, 2);
  assert.equal(step1.members[0].slug, "first-member");
  assert.equal(step1.members[0].membershipStatus, "alumni");
  assert.equal(step1.members[1].slug, "second-member");
  assert.match(
    step1.members[1].profileImage,
    /^\/api\/portraits\/second-member\?v=[a-f0-9]{12}$/
  );
  assert.equal(
    step1.portraitSources["second-member"].sourceUrl,
    "https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUv"
  );

  // Edit member, change photo URL -> immediately produces a new ?v= hash, unpublish first-member
  const step2 = transformSheetRowsToRuntimeData([
    REQUIRED_HEADERS,
    makeRow({ slug: "first-member", fullName: "First Member", published: "FALSE" }),
    makeRow({
      slug: "second-member",
      fullName: "Updated Second Member",
      designation: "Architecture Lead",
      biography: "Updated biography paragraph.",
      profileImage: "https://drive.google.com/file/d/9ZzYxWvUtSrQpOnMlKjIhGf/view",
      displayOrder: "1",
    }),
  ]);

  assert.equal(step2.members.length, 1);
  assert.equal(step2.members[0].fullName, "Updated Second Member");
  assert.equal(step2.members[0].designation, "Architecture Lead");
  assert.equal(step2.members[0].biography.summary, "Updated biography paragraph.");
  assert.notEqual(step2.members[0].profileImage, step1.members[1].profileImage);
  assert.notEqual(step2.version, step1.version);

  // Delete remaining member
  const step3 = transformSheetRowsToRuntimeData([REQUIRED_HEADERS]);
  assert.equal(step3.members.length, 0);
  assert.notEqual(step3.version, step2.version);
});

test("supports Google Drive links, blocks SSRF hosts/IPs/credentials/HTTP, and binds DNS lookup", async () => {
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

test("optimizes portraits to EXIF-free WebP and supports HTTP 304 conditional revalidation", async () => {
  const jpegA = await createSampleJpegWithExif(200, 59, 18);
  const directWebp = await optimizePortraitToWebp(jpegA);
  const meta = await sharp(directWebp).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.exif, undefined);

  const first = await fetchOptimizedPortrait(
    "https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUv",
    {
      fetchImpl: async () =>
        new Response(jpegA, {
          status: 200,
          headers: {
            "content-type": "image/jpeg",
            etag: '"abc123"',
          },
        }),
    }
  );
  assert.equal(first.status, "updated");
  assert.equal(first.etag, '"abc123"');
  const outMeta = await sharp(Buffer.from(first.webpBase64, "base64")).metadata();
  assert.equal(outMeta.format, "webp");
  assert.equal(outMeta.exif, undefined);

  const second = await fetchOptimizedPortrait(
    "https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUv",
    {
      prevMeta: { etag: first.etag, lastModified: first.lastModified },
      fetchImpl: async (_url, opts) => {
        const hdrs = opts.headers;
        assert.equal(hdrs["If-None-Match"], '"abc123"');
        return new Response(null, { status: 304 });
      },
    }
  );
  assert.equal(second.status, "not_modified");
});

test("blocks local path traversal, MIME spoofing, oversized chunked responses, and handles HTTP 429", async () => {
  assert.equal(isValidLocalPortraitPath("/../.env.local"), false);
  assert.equal(isValidLocalPortraitPath("/images/../../.env.local"), false);
  assert.equal(isValidLocalPortraitPath("/images/sample.webp"), true);

  const transformed = transformSheetRowsToRuntimeData([
    REQUIRED_HEADERS,
    makeRow({ slug: "traversal-user", profileImage: "/../.env.local" }),
    makeRow({ slug: "bad-url-user", profileImage: "not-a-valid-image-url" }),
  ]);
  assert.equal(transformed.members[0].profileImage, "");
  assert.equal(transformed.members[1].profileImage, "");

  await assert.rejects(
    () =>
      fetchOptimizedPortrait("https://example.org/fake.jpg", {
        fetchImpl: async () =>
          new Response(Buffer.from("<svg><script>alert(1)</script></svg>"), {
            status: 200,
            headers: { "content-type": "image/jpeg" },
          }),
      }),
    /corrupt header|not permitted|bad dimensions/
  );

  await assert.rejects(
    () =>
      fetchOptimizedPortrait("https://example.org/huge.jpg", {
        fetchImpl: async () => {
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
        },
      }),
    /exceeds 10 MB limit/
  );

  await assert.rejects(
    () =>
      fetchOptimizedPortrait("https://example.org/ratelimit.jpg", {
        fetchImpl: async () =>
          new Response("Too Many Requests", {
            status: 429,
            headers: { "retry-after": "30" },
          }),
      }),
    /Rate limited \(HTTP 429\)/
  );
});

test("rejects duplicate slugs, reserved routes, HTML CSV responses, and invalid social URLs", async () => {
  assert.throws(
    () =>
      transformSheetRowsToRuntimeData([
        REQUIRED_HEADERS,
        makeRow({ slug: "same-slug" }),
        makeRow({ slug: "same-slug", fullName: "Duplicate" }),
      ]),
    /Duplicate slug/
  );

  assert.throws(
    () => transformSheetRowsToRuntimeData([REQUIRED_HEADERS, makeRow({ slug: "admin" })]),
    /reserved route/
  );

  assert.throws(
    () => transformSheetRowsToRuntimeData([REQUIRED_HEADERS, makeRow({ github: "invalid-url" })]),
    /Invalid URL/
  );

  await assert.rejects(
    () =>
      fetchPublishedCsvRows(
        "https://docs.google.com/spreadsheets/d/abc/gviz/tq?tqx=out:csv&sheet=Members",
        async () =>
          new Response("<html><body>Sign in</body></html>", {
            status: 200,
            headers: { "content-type": "text/html" },
          })
      ),
    /HTML login\/error page/
  );

  const parsed = parseCsvRows(toCsvText([REQUIRED_HEADERS, makeRow()]));
  assert.equal(parsed.length, 2);
});
