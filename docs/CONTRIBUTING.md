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

## Automatic production versions

Each production push plans a version from all commits since the last automatic
version commit. Use Conventional Commit subjects to indicate the impact:

- `fix: correct a problem` increments the patch version.
- `feat: add a feature` increments the minor version.
- `feat!: change existing behaviour` or a `BREAKING CHANGE:` commit footer
  increments the major version.

The highest impact wins when multiple commits are deployed together. Other
commit messages default to a patch increment, so every production push has a
version even when a message does not follow the convention. Before the first
automatic version commit, history is examined from the most recent commit that
introduced the current package version.

CI checks and builds using the planned version. Once all checks pass, it commits
the updated root `package.json` and `package-lock.json` to `main` and deploys
that checked build. The built-in GitHub Actions token does not start another
workflow for its own commit. A retry of the same run reuses the recorded
version; if `main` has moved on, the older run refuses to deploy. A failed
deployment can leave its version commit on `main`; rerun that workflow while
its version commit is still the branch tip.

The repository must permit the workflow token to write contents and bypass any
branch rule that prevents the version commit. If not, version recording fails
explicitly and no deployment occurs. Do not manually increment the root package
version as part of normal deployments.
