# LEAD Identity

**Learn. Explore. Adapt. Develop.**

LEAD Identity is the official digital member profile platform of LEAD Club. It provides individual profile pages for club members, showcasing their roles, interests and professional connections.

## Features

- Individual member profile pages
- Automatic Google Sheets synchronization
- Google Drive profile photographs
- Automatic image optimization
- About and social media channels
- Responsive design for desktop, tablet and mobile
- Easy member management without modifying code
- Static website hosting with Vercel

## Tech Stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- Google Sheets
- Google Drive
- Sharp
- Vercel

## How It Works

Google Sheets stores member information, while Google Drive stores profile photographs.

The website retrieves member data, optimizes photographs and automatically generates individual profile pages.

No dedicated backend, database or API credentials are required.

## Getting Started

Install dependencies:

```bash
npm install
```

Configure the `.env.local` file using `.env.example` as a reference.

Start the development server:

```bash
npm run dev
```

## Available Commands

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run sync:members` | Synchronize member data and photographs |
| `npm run build` | Generate the production website |
| `npm run lint` | Check code quality |
| `npm run typecheck` | Check TypeScript errors |
| `npm run test:sync` | Test synchronization |

## Member Management

All member information is managed through Google Sheets.

- Add a row to create a member profile.
- Edit a row to update member information.
- Add a Google Drive sharing link to update photographs.
- Leave unavailable social media fields empty.
- Set `published` to `FALSE` to hide a profile.

Local synchronization runs automatically during development. Production changes require a new deployment.

Only approved public member information and photographs should be included in the published spreadsheet.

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

## License

The source code in this repository is licensed under the [MIT License](./LICENSE) (`Copyright (c) 2026 LEAD Club`).

The MIT License applies **only to the software source code** and does **not** grant rights to:

- Official LEAD Club logo (`public/images/lead-logo*`, `public/images/lead-emblem.webp`, `public/favicon.ico`, `public/apple-touch-icon.png`, `public/icon-*.png`, `public/images/og-home.png`)
- Club branding, names, or trademarks
- College logos or institutional marks
- Member photographs or personal member information
- Third-party copyrighted assets or dependencies governed by their own licenses (including `gsap`, licensed under the GreenSock Standard No-Charge License)
