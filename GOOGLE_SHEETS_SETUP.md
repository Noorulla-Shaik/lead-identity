# Google Sheets & Drive Setup Guide — LEAD Identity (Local Sync)

LEAD Identity reads the **Members** worksheet at `1khLzCEFWTO0kW3gulphChxFnkHhoNU5jimjeu0toeZc` using its published CSV URL (`GOOGLE_SHEETS_CSV_URL`) configured in `.env.local`—no Google Cloud project, API keys, or service accounts required.

---

## 1. Worksheet Setup (`Members`)

1. Open your Google Sheet (`1khLzCEFWTO0kW3gulphChxFnkHhoNU5jimjeu0toeZc`).
2. Confirm the worksheet tab is named **`Members`**.
3. Ensure Row 1 contains these 17 column headers:
   `slug`, `fullName`, `designation`, `department`, `profileImage`, `shortIntroduction`, `biography`, `responsibilities`, `interests`, `linkedin`, `github`, `instagram`, `portfolio`, `email`, `status`, `published`, `displayOrder`
   *(See [templates/LEAD-Club-Member-Directory.csv](./templates/LEAD-Club-Member-Directory.csv) for an importable template.)*
4. Never store confidential or private data in the published worksheet.

### Recommended Usability Setup

- **Freeze Header Row:** Row 1 → **View → Freeze → 1 row**.
- **Dropdown for `status`:** **Data → Data validation** → Dropdown (`Active`, `Alumni`, `Faculty`).
- **Checkbox for `published`:** **Insert → Checkbox**.
- **Duplicate Slug Highlighting (Column A):** Custom formula `=AND(A2<>"", COUNTIF($A$2:$A, A2)>1)`.
- **Protect Row 1:** **Data → Protect sheets and ranges**.

---

## 2. Google Drive Portrait Sharing

1. Upload member portraits to Google Drive.
2. Right-click each image → **Share** → set General Access to **Anyone with the link (Viewer)**.
3. Paste the sharing link directly into the `profileImage` column (supported formats: `/file/d/FILE_ID/view`, `/open?id=FILE_ID`, `/uc?id=FILE_ID`, or direct `https://` image URLs).
4. During local sync, images are downloaded safely, EXIF metadata is stripped, portraits are optimized into `.webp` inside `public/images/synced/`, and obsolete files are cleaned automatically.

---

## 3. Environment Configuration (`.env.local`)

`.env.local` configures local development synchronization:
- `GOOGLE_SHEETS_CSV_URL` — Published CSV URL for the `Members` tab.
- `SYNC_INTERVAL_SECONDS=10` — Automatic polling interval during `npm run dev`.
- `IMAGE_REFRESH_INTERVAL_SECONDS=60` — Periodic re-check interval for unchanged Drive portrait links.

---

## 4. Running Locally

```bash
npm run dev
```

`npm run dev` runs an initial synchronization, starts Next.js at `http://localhost:3000`, and automatically checks Google Sheets every 10 seconds (with portrait revalidation every 60 seconds) without restarting the dev server. To trigger an immediate manual sync or force-refresh cached images:

```bash
npm run sync:members
npm run sync:members -- --refresh-images
```
