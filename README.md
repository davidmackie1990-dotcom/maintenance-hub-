# Maintenance Hub

A small shared maintenance reporting app for Cloudflare Workers + D1.

## Included
- Public staff fault reporting form (no account required)
- Shared searchable job list and job history
- Maintenance updates protected by a shared PIN
- 2–5 letter updater initials recorded with server timestamps
- Statuses: Reported, Inspected, Parts ordered, Parts arrived, In progress, Resolved
- Optional photo attachment (compressed in browser; max upload 500 KB)
- Responsive phone/tablet/desktop layout

## Important access model
Anyone with the public URL can submit a report and view all jobs. Only people who know the maintenance PIN can add progress updates. The shared PIN does not individually verify a person's identity; initials are self-entered. Do not use this for sensitive or confidential information. For a public-facing deployment, consider adding rate limiting/Turnstile and stronger staff authentication later.

## Deploy to Cloudflare (free tier, within current plan limits)
1. Create a Cloudflare account at https://dash.cloudflare.com/sign-up.
2. Install Node.js (LTS) and run `npm install -g wrangler`.
3. In this folder, run `wrangler login` and authorise the Cloudflare account.
4. Create the database: `wrangler d1 create maintenance-hub-db`.
5. Copy the returned database ID into `wrangler.toml`, replacing `REPLACE_WITH_D1_DATABASE_ID`.
6. Create tables: `wrangler d1 execute maintenance-hub-db --remote --file=./schema.sql`.
7. Set a strong maintenance PIN (at least 8 digits/characters): `wrangler secret put MAINTENANCE_PIN`.
8. Deploy: `wrangler deploy`.
9. Wrangler prints the live `workers.dev` URL. Open it on a phone and test a report and a maintenance update.
10. Create one QR code pointing to that exact URL using a trusted QR generator, print it, and place it in the building. The QR target stays the same unless you change the app URL.

## Local preview
Run `npm install -g wrangler`, then `wrangler dev`. For local database testing, create a local D1 database and apply `schema.sql` as described in Cloudflare D1 documentation.

## Free plan note
Cloudflare offers free Workers and D1 allowances, but limits and pricing can change. Usage above free allowances may incur charges. Check current limits before production use: https://developers.cloudflare.com/workers/platform/pricing/ and https://developers.cloudflare.com/d1/platform/pricing/.

## Files
- `src/worker.js`: API and database operations
- `public/`: web interface
- `schema.sql`: D1 schema
- `wrangler.toml`: deployment configuration
