# Member Data Management Guide

LEAD Identity uses **Google Sheets** (`Members` worksheet) published as CSV via `GOOGLE_SHEETS_CSV_URL` and automatically synchronized into `src/data/members.json` during `npm run dev` (every 10 seconds by default) and `npm run build`.

See [GOOGLE_SHEETS_SETUP.md](./GOOGLE_SHEETS_SETUP.md) for sheet and Google Drive setup.

## Worksheet Columns (`Members`)

| Column | Required | Description |
| --- | --- | --- |
| `slug` | Yes | Lowercase kebab-case URL identifier (e.g. `shaik-noorulla` → `/shaik-noorulla`). |
| `fullName` | Yes | Member's display name. |
| `designation` | Yes | Official LEAD Club designation or role. |
| `department` | No | Academic department (hidden if empty). |
| `profileImage` | No | Google Drive sharing URL, public `https://` image URL, or `/images/...` local path. Blank uses the initials portrait. |
| `shortIntroduction` | Yes | Concise intro displayed in the profile hero and page description. |
| `biography` | Yes | Personal biography displayed in the About section. |
| `responsibilities` | No | Responsibilities within LEAD Club (hidden if empty). |
| `interests` | No | Personal interests (hidden if empty). |
| `linkedin` | No | Public LinkedIn profile `https://` URL. |
| `github` | No | Public GitHub profile `https://` URL. |
| `instagram` | No | Public Instagram profile `https://` URL. |
| `portfolio` | No | Personal website `https://` URL. |
| `email` | No | Public professional/institutional email (never private emails). |
| `status` | Yes | `Active`, `Alumni`, or `Faculty`. |
| `published` | Yes | `TRUE` publishes the profile; `FALSE` excludes it completely from `src/data/members.json` and routes. |
| `displayOrder` | No | Numeric sort order on the homepage directory (ascending). |
