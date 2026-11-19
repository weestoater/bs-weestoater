# weestoater

weestoater boostrap version - salt-ds removed

## GitLab deployment

The GitLab build needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
configured as CI/CD variables (Settings > CI/CD > Variables). Use normal
variable values, not file variables, and ensure their environment scope and
protected setting allow the deployment pipeline to access them.

Vite embeds both values in the public frontend at build time. Use only the
Supabase project URL and its public anonymous or publishable key; never use a
service-role or secret key. After setting or changing these variables, run a
new pipeline to rebuild and deploy the site.

## Agentic AI assistance

As part of the ever evolving face of web development, I've decided to get Agentic AI involved in making this site more performant and CI/CD driven. With that in mind, I've created a raft of tests using Claude Sonnet and am in the process of getting them hooked up to GitHub Actions, with varying levels of success.
