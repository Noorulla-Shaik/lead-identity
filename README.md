# LEAD Identity — Official Digital Member Profiles

**LEAD Club** — *Learn. Explore. Adapt. Develop.*

LEAD Identity is a lightweight Next.js App Router member portfolio and digital identity registry synchronized automatically during local development from a published **Google Sheets CSV URL** (`GOOGLE_SHEETS_CSV_URL`), with automatic **Google Drive** portrait downloading, EXIF stripping, and WebP optimization.

## Architecture

```
Google Sheet ("Members" published CSV) + Google Drive Portraits
  └─▶ Local Dev Auto-Sync (scripts/dev-with-sync.mjs every 10s) OR Production Build Sync
        └─▶ Optimized WebP Portraits (public/images/synced/) + src/data/members.json
              └─▶ Next.js App Router Static Export (/, /<slug>, /404)
```

- **Zero Cloud Credentials Required:** Uses the published `Members` worksheet CSV URL (`GOOGLE_SHEETS_CSV_URL`) and publicly shared ("Anyone with the link") Google Drive portraits.
- **Automatic Local Polling:** Running `npm run dev` executes an immediate initial sync and checks Google Sheets every `10` seconds (`SYNC_INTERVAL_SECONDS`, local dev only), updating `src/data/members.json` only when changes occur without restarting Next.js.
- **Portrait Optimization & Caching:** Extracts Drive file IDs (`/file/d/ID/view`, `/open?id=ID`, `/uc?id=ID`), strips EXIF metadata via `sharp`, converts portraits to content-hashed `.webp` files in `public/images/synced/`, cleans obsolete caches automatically, and re-validates unchanged links every `60` seconds (`IMAGE_REFRESH_INTERVAL_SECONDS`, local dev only).
- **Static Export Ready:** Uses Next.js App Router with `output: "export"` and `generateStaticParams` for Vercel static deployment (`out/`).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run initial sync, start Next.js dev server, and poll Sheets every 10s |
| `npm run sync:members` | Manual one-shot sync (`--refresh-images` forces portrait re-check) |
| `npm run validate:members` | Validate `src/data/members.json` schema, slugs, and local images |
| `npm run test:sync` | Run automated unit & integration tests for CSV sync & WebP caching |
| `npm run typecheck` | Run TypeScript checks (`tsc --noEmit`) |
| `npm run lint` | Run ESLint checks |
| `npm run build` | Fetch CSV, optimize portraits, validate records, and build static `out/` |

## Documentation

- [GOOGLE_SHEETS_SETUP.md](./GOOGLE_SHEETS_SETUP.md) — Google Sheet setup, CSV URL, and Google Drive portrait sharing guide.
- [MEMBER_DATA_GUIDE.md](./MEMBER_DATA_GUIDE.md) — Column mapping and publishing controls.
- [DEPLOYMENT.md](./DEPLOYMENT.md) — GitHub & Vercel deployment guide, environment variables, and future automatic sync.
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) — Warm Ivory & Burnt Orange editorial visual specification.
