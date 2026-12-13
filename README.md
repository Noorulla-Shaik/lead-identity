# LEAD Identity

**Learn. Explore. Adapt. Develop.**

LEAD Identity is the official digital member profile platform of LEAD Club. It provides individual profile pages for club members, showcasing their roles, interests and professional connections.

## Runtime Architecture

Google Sheets stores member information, and Google Drive stores profile photographs. No dedicated database, external backend, build-time JSON snapshots, or Vercel Deploy Hooks are required.

```
Google Sheet ("Members" CSV) + Google Drive Portraits
  └─▶ Next.js Server Runtime (unstable_cache + single-flight + bounded stale retention)
        ├─▶ Directory (/), Dynamic Profiles (/[slug]), Metadata & Sitemap (/sitemap.xml)
        ├─▶ Open-Tab Auto-Refresh (/api/sync-status checked on visible tabs)
        └─▶ Secure Portrait Optimization (/api/portraits/[slug]?v=<hash> → EXIF-free WebP)
```

- **Live Sheet Updates (`SYNC_INTERVAL_SECONDS=300`):** Changes in Google Sheets (adding/editing/deleting/publishing/unpublishing/reordering members) automatically reflect on the live site after server cache revalidation without commits or Vercel redeployments.
- **Instant Photo URL Invalidation (`IMAGE_REFRESH_INTERVAL_SECONDS=3600`):** Remote/Google Drive links are converted to content-hashed opaque endpoints (`/api/portraits/[slug]?v=<hash>`). Changing a photo link in Google Sheets updates `v=<hash>` immediately; unchanged links revalidate via HTTP `304`/`ETag` every 3600s and optimize via `sharp` (WebP, EXIF stripped, no writes to `public/`).
- **Resilient Caching:** Concurrent requests share one upstream fetch (single-flight), and temporary upstream errors preserve the last valid cached data within `STALE_MAX_AGE_SECONDS` (default 24h) without overwriting valid caches.
- **Strict Security:** Socket-bound DNS validation (`https.request` pinned `lookup` preventing DNS rebinding), `https:` enforcement, redirect hop checks, streaming byte caps, pixel/format validation, XSS URL sanitization, and Vercel production security headers.

## Getting Started

Install dependencies:

```bash
npm install
```

Configure `.env.local` using `.env.example` as a reference:

```env
GOOGLE_SHEETS_CSV_URL=https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/gviz/tq?tqx=out:csv&sheet=Members
NEXT_PUBLIC_SITE_URL=http://localhost:3000
SYNC_INTERVAL_SECONDS=300
IMAGE_REFRESH_INTERVAL_SECONDS=3600
```

Start the development server:

```bash
npm run dev
```

Or verify a production server build locally:

```bash
npm run build
npm run start
```

## Available Commands

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server with runtime Google Sheets sync |
| `npm run build` | Build production Next.js App Router server bundle |
| `npm run start` | Run production Next.js server locally (`next start`) |
| `npm run lint` | Check code quality |
| `npm run typecheck` | Check TypeScript errors |
| `npm run test:sync` | Run runtime synchronization, caching & security tests |

## Member Management

All member information is managed directly through Google Sheets (`Members` tab):

- Add a row with `published = TRUE` to make a profile live at `/<slug>` automatically.
- Edit any field or `displayOrder` to update the directory and profile on the next cache cycle.
- Paste a public Google Drive sharing link (`Anyone with the link → Viewer`) in `profileImage`.
- Set `published = FALSE` or remove a row to unpublish/delete it (returns `404` after cache refresh).
- Leave optional social media fields empty to hide them automatically.

Only approved public member information and photographs should be included in the published spreadsheet, because published Google Sheets CSV URLs expose all rows in that worksheet (including `published = FALSE` rows).

## Official Website

[leadclub.xyz](https://leadclub.xyz)

## Maintained By

**LEAD Club**
KITS Akshar Institute of Technology

Built for the community, by the community.

## License

The source code in this repository is licensed under the [MIT License](./LICENSE) (`Copyright (c) 2026 LEAD Club`).

The MIT License applies **only to the software source code** and does **not** grant rights to:

- Official LEAD Club logo (`public/images/lead-logo*`, `public/images/lead-emblem.webp`, `public/favicon.ico`, `public/apple-touch-icon.png`, `public/icon-*.png`, `public/images/og-home.png`)
- Club branding, names, or trademarks
- College logos or institutional marks
- Member photographs or personal member information
- Third-party copyrighted assets or dependencies governed by their own licenses (including `gsap`, licensed under the GreenSock Standard No-Charge License)
