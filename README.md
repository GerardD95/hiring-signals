# hiring-signals

Weekly lead lists of companies actively hiring a given role (security, DevOps, data, sales and more), built from public Greenhouse, Lever and Ashby job-board APIs. A $0 static site on GitHub Pages: https://gerardd95.github.io/hiring-signals/

- Free: role pages with the freshest 25 leads, keyword counts, a 10-lead sample CSV per role (`/samples/<role>.csv`).
- Premium (not on sale, payments off): full CSV per role, built every run into a private workflow artifact. See [docs/PREMIUM.md](docs/PREMIUM.md).

## How it works
`config/companies.json` lists verified boards (`node scripts/discover.mjs` probes candidates in `config/candidates.txt`). The weekly workflow runs `scripts/fetch.mjs` (normalize jobs), `scripts/build.mjs` (leads, pages, CSVs, sitemap, JSON-LD) and deploys `dist/`.

```
npm test
node scripts/fetch.mjs && SITE_BASE=/ node scripts/build.mjs   # dist/ is plain static files, host anywhere (Cloudflare Pages: SITE_BASE=/)
```

## Data and terms
Only public job-posting data from the boards companies publish themselves; no contact data, no personal data, polite request rate, identifying User-Agent. Postings link back to the original. Request removal of a company via an issue. Code: MIT.
