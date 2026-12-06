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
npm run db:migrations
npm run build
npm run check:bundle
npm run check:pwa
```

Playwright starts the development server automatically. Install Chromium once
before the first end-to-end run. E2E tests run locally, not in GitLab CI/CD.
The migration check applies every SQL
migration in timestamp order twice to a disposable PGlite database, so it does
not require Docker or local Postgres. The JavaScript bundle budget is 1 MiB
gzipped; GitLab CI also checks the PWA build artifacts.

## GitLab CI/CD

Merge request pipelines run lint, unit/coverage, migration, and build
checks. The default branch can deploy to the production environment over
verified FTPS. Configure these GitLab CI/CD variables:

| Variable | Purpose | Handling |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Public Supabase project URL embedded at build time | Public value; never use a service-role URL/key |
| `VITE_SUPABASE_ANON_KEY` | Public anonymous/publishable key embedded at build time | Public value; never use a service-role key |
| `FTP_HOST` | FTPS deployment host | Mask and protect |
| `FTP_USER` | FTPS deployment username | Mask and protect |
| `FTP_PASSWORD` | FTPS deployment password | Mask and protect |
| `PRODUCTION_URL` | URL shown for the production environment | Set to the site's HTTPS URL |

Protect `main` and restrict deployment variables to protected refs. The FTPS
server must support TLS and present a valid certificate chain; deployment
verification is intentionally enabled. Do not disable certificate checks to
work around host configuration problems.

GitLab security scan templates are included in the pipeline. Their availability
depends on the GitLab tier; remove a template only if GitLab reports a tier
restriction. Scan findings, push protection, variable settings, and protected
branch rules must be reviewed in the GitLab project.

See the [CI/CD checklist](docs/CICD-TODO.md) for remaining GitLab settings and
the [contributor guide](docs/CONTRIBUTING.md) for the development workflow.
The [GitHub Actions migration guide](docs/GITHUB_ACTIONS_MIGRATION_GUIDE.md)
describes a planned migration; it does not mean GitHub deployment is active.
