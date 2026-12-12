# Production Deployment Guide — GitHub & Vercel

LEAD Identity uses Next.js App Router with static export (`output: "export"`, `images: { unoptimized: true }`, `devIndicators: false`). Generated snapshots (`src/data/members.json`) and synced portraits (`public/images/synced/`) are excluded from Git and freshly synchronized from Google Sheets during every build.

---

## 1. Required Vercel Environment Variables

Configure these in **Vercel → Project Settings → Environment Variables**:

| Variable | Required | Value |
| --- | --- | --- |
| `GOOGLE_SHEETS_CSV_URL` | **Yes** | Published Google Sheets CSV URL for the `Members` tab |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Confirmed production URL (no trailing slash), e.g. `https://leadclub.vercel.app` |

> Do **not** set `SYNC_INTERVAL_SECONDS` or `IMAGE_REFRESH_INTERVAL_SECONDS` in production; local polling does not run during `npm run build`.
> Never prefix `GOOGLE_SHEETS_CSV_URL` with `NEXT_PUBLIC_`.

---

## 2. Recommended Vercel Build Settings

- **Framework Preset:** Next.js
- **Build Command:** `npm run build`
  *(Runs `node scripts/sync-members.mjs --build && node scripts/validate-members.mjs && next build`)*
- **Output Directory:** `out`
- **Install Command:** `npm ci`
- **Node.js Version:** `20.x` or `22.x`

### Production Build Behavior

1. Fetches the latest `Members` CSV from `GOOGLE_SHEETS_CSV_URL` (fails the build if missing or unreachable—never silently falls back to stale data).
2. Validates all rows, slugs, reserved routes, and public URLs.
3. Downloads and optimizes public Google Drive / HTTPS portraits to `.webp` without EXIF metadata into `public/images/synced/`.
4. Generates static routes (`/`, `/<slug>`, `/404`, `/sitemap.xml`, `/robots.txt`) into `out/` for published members only (`published = TRUE`).

---

## 3. Future Automatic Synchronization (Post-Deploy)

Once your first Vercel deployment is live:

1. Create a **Vercel Deploy Hook** in **Vercel → Project Settings → Git → Deploy Hooks**.
2. Add an Apps Script menu or debounced trigger inside Google Sheets to call the Deploy Hook URL (stored safely in **Script Properties**, never in spreadsheet cells or Git) whenever club managers finish editing the `Members` worksheet.
