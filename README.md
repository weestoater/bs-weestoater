# weestoater

A React, TypeScript, and Vite website with Supabase-backed content and
administration features.

## Requirements

- Node.js 22
- npm

## Local setup

```bash
npm ci
npm run dev
```

The frontend uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Put these
public project settings in `.env.local` for local development. Do not put a
service-role key in a `VITE_` variable or expose it in the browser. The
repository's `.env.example` also lists server-side integrations; use placeholders
there and keep real values in ignored local environment files or a secret
manager.

## Checks

```bash
npm run lint
npm test
npm run test:coverage
npx playwright install chromium
npm run test:e2e
npm run test:a11y
npm run db:migrations
npm run build
npm run check:bundle
npm run check:pwa
```

Playwright starts the development server automatically. Install Chromium once
before the first end-to-end run. `test:a11y` runs the axe accessibility scans
across pages and themes. E2E tests run locally, not in GitHub CI.
The migration check applies every SQL
migration in timestamp order twice to a disposable PGlite database, so it does
not require Docker or local Postgres. The JavaScript bundle budget is 1 MiB
gzipped; GitHub CI also checks the PWA build artifacts.

## GitHub CI/CD

Pull requests and pushes to `main` run lint, unit/coverage, migration and build
checks. The build includes the GitHub Actions run number in the default footer.
The production deployment job deploys the checked build artifact over FTPS
only after all checks pass on a push to `main`. Production versions are
incremented automatically from commit messages; see the
[contributor guide](docs/CONTRIBUTING.md#automatic-production-versions).

To prepare the cutover:

1. Back up the live site and confirm its FTPS server supports TLS with a valid
   certificate. The destination is `/public_html/`, as in the GitLab pipeline.
2. In GitHub **Settings → Environments**, create `production` and restrict
   deployment to `main`. Add these environment secrets (never commit them):

   | Secret | Purpose |
   | --- | --- |
   | `FTP_HOST` | FTPS deployment host |
   | `FTP_USER` | FTPS username |
   | `FTP_PASSWORD` | FTPS password |

3. Under **Settings → Secrets and variables → Actions → Variables**, configure:

   | Repository variable | Purpose |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Public Supabase project URL embedded at build time |
   | `VITE_SUPABASE_ANON_KEY` | Public anonymous/publishable key embedded at build time |
   | `PRODUCTION_URL` | Optional HTTPS URL displayed for the production environment |

4. Allow the workflow's `GITHUB_TOKEN` to write repository contents and allow
   the GitHub Actions bot to push version commits to the protected `main`
   branch. If branch protection or repository policy prevents this, the
   `record-version` job fails and deployment stops; configure an approved
   bypass before enabling this workflow.
5. Disable the GitLab deploy job and wait for any active GitLab deployment to
   finish before merging the reviewed workflow.
6. Push a reviewed change to `main` if the workflow is already merged.
   Check **Actions → deploy-production** and verify the live site and footer.
   The build number is the GitHub CI workflow run number; rerunning the same
   workflow retains that number. Custom footer text must include `{{build}}`.

Protect `main`, never use a Supabase service-role key in the frontend, and do
not disable certificate verification. GitHub's concurrency control does not
coordinate with GitLab, so never allow both systems to deploy simultaneously.
The legacy [GitLab pipeline](.gitlab-ci.yml) remains available for rollback.
See the [contributor guide](docs/CONTRIBUTING.md) for the development workflow.

## Nightly security checks

The `Security` GitHub Actions workflow runs nightly at 02:30 UTC. It performs
an npm dependency audit and a CodeQL JavaScript/TypeScript analysis. It can
also be started manually from **Actions → Security → Run workflow**.

Dependabot checks npm packages and GitHub Actions weekly and opens dependency
update pull requests.

The npm overrides for `css-what` under SVGO and `glob` under Workbox address
security advisories until those upstream packages accept patched versions.
They cross upstream major-version ranges; recheck SVG optimization and PWA
precache generation when changing or removing them.
