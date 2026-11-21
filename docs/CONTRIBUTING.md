# Contributing

## Development setup

Use Node.js 22 and npm. From the repository root:

```bash
npm ci
```

For local development, set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` in `.env.local`. These are public frontend settings;
never put a Supabase service-role key in a `VITE_` variable or expose it to the
browser.

## Checks

Run the relevant checks before opening a merge request:

```bash
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
npm run db:migrations
npm run build
npm run check:bundle
npm run check:pwa
```

Playwright starts the Vite development server automatically. Install Chromium
once before the first end-to-end run. The migration check uses PGlite and does
not require Docker or a local Postgres installation.

## Merge requests

Use a short, imperative commit message. Open merge requests against `main`,
describe the user-visible or operational impact, and include a test plan.
Attach screenshots for visual changes. Do not commit credentials, local
environment files, or generated build/test output.
