# Security Policy

## Reporting a Vulnerability

If you discover a security or privacy vulnerability in **LEAD Identity** (`Noorulla-Shaik/lead-identity`), please do **not** open a public issue.

Instead, report it confidentially using **GitHub Private Vulnerability Reporting** under the repository's **Security → Advisories → Report a vulnerability** tab so the maintainers can investigate and remediate the issue before public disclosure.

Please include:
- A clear description of the vulnerability and potential impact
- Steps to reproduce or affected files
- Any suggested remediation

## Data & Privacy Boundaries

- LEAD Identity is a static frontend application; do not store secrets, credentials, API keys, or private member data (personal emails, phone numbers, registration numbers, or confidential Drive files) in this repository or in any published Google Sheets CSV worksheet.
- Always configure `GOOGLE_SHEETS_CSV_URL` exclusively in `.env.local` (never committed) or encrypted Vercel Environment Variables (never prefixed with `NEXT_PUBLIC_`).
