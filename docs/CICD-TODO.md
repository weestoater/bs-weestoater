# CI/CD and Repo Improvements Checklist

Work top to bottom. Each phase is small enough for one branch and one merge request.
Tick items off as you go (`- [x]`).

---

## Phase 1: Quick repo hygiene (local, no CI risk)

- [x] Pick ONE package manager (npm or yarn)
  - [x] Keep `package-lock.json`; remove the unused `yarn.lock`
  - [x] Set `packageManager`, `engines`, and CI install commands for npm
  - [x] Make `.gitlab-ci.yml` use `npm ci`
- [x] Align Node versions: `.nvmrc`, CI image (`node:22`) and `engines.node`
- [x] Remove committed junk and ignore it
  - [x] Remove `bash.exe.stackdump` and `dynamic-card-debug.json`
  - [x] Untrack `.vs/` while keeping local files
  - [x] Add `.vs/`, `*.stackdump`, `dynamic-card-debug.json` to `.gitignore`
- [x] Check `.github/`; its disabled GitHub Pages deployment has no GitLab-specific functionality to port, so remove it
- [x] Resolve the duplicate ESLint configs
  - [x] Keep `eslint.config.js` (flat config, required by ESLint 10)
  - [x] Delete `.eslintrc.cjs`
  - [x] Remove `--ext ts,tsx` from the `lint` script
  - [x] Run `npm run lint` locally and confirm it passes
- [x] Review `archive/` and `AUTOMATION/`; retain historical data and reusable setup guides, which are not app runtime dependencies

Verify locally:

```bash
npm ci && npm run lint && npm run test && npm run build
```

---

## Phase 2: Fix the existing pipeline (`.gitlab-ci.yml`)

- [x] Add `workflow:rules` so pipelines run for merge requests and the default branch, without duplicates
  ```yaml
  workflow:
    rules:
      - if: $CI_PIPELINE_SOURCE == "merge_request_event"
      - if: $CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS
        when: never
      - if: $CI_COMMIT_BRANCH
  ```
- [x] Replace `node_modules/` and `coverage/` caching with the npm download cache, keyed on the lockfile
  ```yaml
  default:
    cache:
      key:
        files: [package-lock.json]
      paths: [.npm/]
  ```
  - [x] Use `npm ci --cache .npm --prefer-offline`
- [x] Run `lint` and `test` in parallel (same stage)
- [x] Add coverage and test reports
  - [x] Add a `junit` reporter and coverage `cobertura` output in `vite.config.ts` (vitest)
  - [x] Add the coverage regex to the `test` job
  - [x] Add `artifacts:reports:junit` and `artifacts:reports:coverage_report`
- [x] Add `expire_in: 1 week` to the build artifacts
- [x] Lock down the `deploy` job
  - [x] Restrict deployment to the default branch and exclude scheduled pipelines
  - [x] Add the production environment; set `PRODUCTION_URL` in GitLab variables
  - [x] Add `resource_group: production` to stop overlapping deploys
  - [x] Add `needs: [build]`

---

## Phase 3: Security scanning

- [x] Add the templates to `.gitlab-ci.yml`
  ```yaml
  include:
    - template: Security/Secret-Detection.gitlab-ci.yml
    - template: Security/SAST.gitlab-ci.yml
    - template: Security/Dependency-Scanning.gitlab-ci.yml
  ```
  - [ ] Confirm the GitLab tier supports each scanner; remove any that fail with a tier error
- [ ] Turn on secret push protection (Settings > Security configuration). Requires GitLab project access
- [ ] Review the first scan results and triage or fix findings after a GitLab pipeline runs
- [ ] Rotate any secret flagged in history (Supabase keys, FTP password); requires secret-store access
- [x] Replace `set ssl:verify-certificate no` with required FTPS and certificate verification
  - [ ] Confirm the deployment host supports FTPS with a valid certificate; otherwise migrate it to SFTP/SSH
- [ ] Settings > CI/CD > Variables
  - [ ] Mark `FTP_PASSWORD`, `FTP_USER`, `FTP_HOST` as **Masked**
  - [ ] Mark the deploy variables as **Protected** and protect `main`
  - [ ] Confirm `VITE_SUPABASE_ANON_KEY` is the anon key only (never the service role key)

---

## Phase 4: End-to-end and accessibility tests

- [x] Confirm e2e tests run locally: `npx playwright install chromium && npm run test:e2e`
- [x] Run e2e tests locally rather than in GitLab CI/CD to reduce pipeline time
- [x] Keep the axe accessibility checks in the local e2e run and fail on serious violations

---

## Phase 5: Supabase and database checks

- [x] Review `supabase/` migrations for ordering and idempotency; make the initial Strava policy migration rerunnable
- [x] Add a `db-migrations` job that applies migrations to a throwaway PGlite database
- [x] Fail the job if any migration errors
- [x] Document how to run it locally in the README

---

## Phase 6: Merge request workflow (GitLab settings)

- [ ] Settings > Merge requests
  - [ ] Enable **Pipelines must succeed** (currently off)
  - [ ] Enable **All threads must be resolved**
  - [ ] Consider squash by default
- [ ] Protect `main` (no direct pushes, merge via MR)
- [x] Add `.gitlab/merge_request_templates/Default.md` (summary, test plan, screenshots)
- [x] Add `.gitlab/issue_templates/Bug.md` and `Feature.md`
- [x] Add a `CODEOWNERS` file for key paths (`backend/`, `supabase/`, `.gitlab-ci.yml`)
- [ ] Optional: enable merge trains if multiple people contribute

---

## Phase 7: Dependency and quality automation

- [x] Add a scheduled `npm audit --omit=dev` job
- [ ] Create a scheduled pipeline (CI/CD > Schedules): nightly security scans and dependency audit; requires GitLab project access
- [x] Add PWA build-artifact checks; Lighthouse is not run in GitLab CI/CD
- [x] Add a 1 MiB gzipped JavaScript bundle-size budget on `dist/`

---

## Phase 8: Previews and docs

- [ ] Configure a review app per merge request; requires Netlify GitLab integration or GitLab Pages project settings
- [x] Rewrite the `README.md`
  - [x] Add setup and run instructions
  - [x] Document required environment variables
  - [x] Add a CI/CD variables table
  - [x] Document unit and e2e test commands
- [x] Add `docs/CONTRIBUTING.md` (branching, commit style, how to run checks)
- [x] Tidy `docs/`: link this checklist from the README

---

## Final check

- [ ] A GitLab merge request pipeline successfully runs lint, test, security scans and build
- [ ] Configure protected `main` and verify production deploy under Operate > Environments
- [ ] No secrets in the repo or in plain CI variables
- [ ] Local `npm ci && npm run lint && npm run test && npm run build` is green

Local verification note: `npm ci`, lint, unit tests, migration tests, e2e,
`npx vite build`, bundle/PWA checks, and Lighthouse pass. The `tsc` phase of
`npm run build` currently fails on this checkout because ignored
`backend/node_modules` resolves a separate `@supabase/supabase-js` copy from
the root install. Verify the full build in a clean CI runner; local backend
dependencies were left untouched.
