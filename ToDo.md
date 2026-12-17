# ToDo:

The code work is mostly done. **Your next step is GitLab project setup, then run a merge request pipeline.** The remaining checklist is in `docs/CICD-TODO.md`.

1. **Configure GitLab CI/CD variables** using the list in `README.md`: add the Supabase URL and anon key, FTP host/user/password, and production URL. Mask and protect the FTP credentials; protect deploy variables. The Supabase anon key is public, but **never use a service-role key** in a `VITE_` variable.
2. **Protect `main` and set merge requirements:** require successful pipelines and resolved discussion threads. Squash-by-default is optional.
3. **Enable secret push protection** and check whether your GitLab tier supports each included scanner.
4. **Open an MR and review the pipeline**—especially build and security scan results. Rotate any credentials flagged by scans; keep them out of source control and plain CI variables.
5. **Confirm the hosting server supports FTPS with a valid certificate** before deploying. After the pipeline succeeds, verify the deployment under GitLab’s production environment.
6. **Nightly pipeline schedule:** GitHub Actions runs the nightly `Security` workflow for npm dependency auditing and CodeQL analysis. Dependabot checks npm and GitHub Actions dependencies weekly. Run E2E tests locally when needed.

Review apps and merge trains are optional. One caveat: local `npm run build` still hits a TypeScript error from the ignored nested `backend/node_modules`; the Vite build itself passes. Let the clean GitLab runner test the full build first—if it fails there too, that needs a code fix.