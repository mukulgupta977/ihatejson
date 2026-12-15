# ihatejson

Free, fast, private JSON tools that run 100% in the browser.

- **Formatter**: beautify, minify, validate, auto-fix, tree view and path queries (`/`)
- **JSON → CSV** (`/json-to-csv/`), **CSV → JSON** (`/csv-to-json/`)
- **JSON → YAML** (`/json-to-yaml/`), **JSON → TypeScript** (`/json-to-typescript/`)
- **JSON Diff** (`/json-diff/`), plus the **Privacy** page (`/privacy/`)

No framework, no build step for deploying, no backend, no trackers. Every page has a
Content-Security-Policy with `connect-src 'none'`, so the browser blocks the page from
sending data anywhere.

## Project layout

```
assets/        CSS + JS (core.js = parser/repair/UI helpers, one JS file per tool)
scripts/       build.mjs generates all the HTML pages from one template
*/index.html   generated pages (committed, so GitHub Pages serves them directly)
```

## Edit and rebuild

Page HTML (nav, text, FAQ, SEO tags) lives in `scripts/build.mjs`. After changing it, run:

```bash
node scripts/build.mjs
```

## Preview locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy to GitHub Pages

1. Create a GitHub repo (e.g. `ihatejson`) and push this folder to `main`.
2. In the repo, go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, then `main` / `root`.
3. Custom domain: buy `ihatejson.com` (or similar), add a `CNAME` file containing just the domain,
   and point the DNS at GitHub Pages (four `A` records plus a `www` CNAME; see GitHub's docs).
   Then tick **Enforce HTTPS**.
4. If your domain isn't `ihatejson.com`, update `SITE` in `scripts/build.mjs` and rebuild
   (it's used in canonical URLs and the sitemap).
5. Submit `https://yourdomain/sitemap.xml` in Google Search Console.

## Before adding ads or analytics

The CSP blocks third-party scripts and network calls. Adding ads (Carbon/EthicalAds/AdSense)
means loosening the CSP in `scripts/build.mjs` and updating the Privacy page to match.
