# Deploying

Sonitor is published at https://sonitor.music as static files on Cloudflare
Workers (static assets only, no Worker script; free plan). GitHub Actions
deploys every push to `main` after lint, tests, typecheck and build pass
(`.github/workflows/ci.yml`). Pull requests run the same checks without
deploying.

| File | Role |
| --- | --- |
| `wrangler.jsonc` | Worker name, `dist/` as the asset directory, the `sonitor.music` custom domain |
| `public/_headers` | Security headers and cache rules, copied into `dist/` by Vite |
| `.github/workflows/ci.yml` | Checks, then deploys the checked `dist/` with `wrangler deploy` |
| `.node-version` | Node version for CI |

## One-time setup

1. **Zone.** In the Cloudflare dashboard, wait until `sonitor.music` shows as
   *Active* (the nameserver change has propagated). Custom domains cannot be
   attached before then.
2. **API token.** *My Profile → API Tokens → Create Token → "Edit Cloudflare
   Workers" template.* Limit *Account Resources* to your account and *Zone
   Resources* to `sonitor.music`. The template already grants Workers Routes
   edit on zones, which the custom domain needs.
3. **Account ID.** Shown on the account home page or in the zone's
   *Overview* sidebar.
4. **GitHub secrets.** In the repository, *Settings → Secrets and variables →
   Actions*, add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The
   deploy job uses a `production` environment, which GitHub creates on the
   first run; add protection rules there if you want manual approval.
5. **www redirect.** Add a DNS record `www` of type `AAAA` with content `100::`,
   *Proxied*. Then *Rules → Redirect Rules → Create rule → template "Redirect
   from WWW to root"* (301, preserve query string). The app is served from one
   origin only, so offline storage and saved settings are not split.
6. **First deploy.** Push to `main` (or run the workflow by hand from the
   Actions tab). Wrangler creates the Worker, the DNS record for the apex
   and its certificate. The first certificate can take a few minutes.

Optional, under the zone: *SSL/TLS → Edge Certificates → Always Use HTTPS*
on, and minimum TLS version 1.2.

## Deploying by hand

```sh
pnpm exec wrangler login   # once, opens the browser
pnpm release               # build, then upload dist/
```

`pnpm exec wrangler deploy --dry-run` checks the config and lists the files
without uploading. `pnpm exec wrangler dev` serves `dist/` locally with the
`_headers` rules applied, which `pnpm preview` does not do.

## Rolling back

`pnpm exec wrangler deployments list`, then
`pnpm exec wrangler rollback <version-id>`, or use *Workers & Pages → sonitor →
Deployments* in the dashboard. Installed copies pick up the rolled-back
version through the service worker on their next visit.

## Notes

- Everything in `dist/` is uploaded. A single file must stay under 25 MiB and
  the whole deployment under 20,000 files (free plan). Sound banks are the
  part that grows.
- The Content Security Policy in `_headers` allows same-origin requests
  only. If a feature ever needs another origin, it has to be added there, but
  the app is meant to make no outside requests at all (see CLAUDE.md).
- Hashed files under `/assets/` are cached for a year. `index.html`, `sw.js`,
  `registerSW.js` and the manifest are revalidated on every load, so a new
  deploy reaches users on their next visit.
