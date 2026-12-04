# IndexNow setup

IndexNow notifies Bing (and any IndexNow-aware engine — DuckDuckGo, Yandex, Seznam, Naver) the moment we deploy new content, instead of waiting for the next crawl. Bing's index also powers Copilot, Perplexity's fallback, and many AI-search citations.

## Setup (done 2026-12-04)

1. A random 32-hex key lives in `public/<KEY>.txt` (the file contains only the key). Cloudflare Pages serves it at `https://yanqing.app/<KEY>.txt`; IndexNow fetches it to verify ownership.
2. The same key is the GitHub Actions secret `INDEXNOW_KEY`.
3. `.github/workflows/deploy.yml` runs `node scripts/indexnow-ping.mjs` after `wrangler pages deploy`, so the key file and new pages are live before the ping.

To rotate: generate a new key, replace the `public/*.txt` key file, and `gh secret set INDEXNOW_KEY` with the new value.

## How it fires

`scripts/indexnow-ping.mjs` reads `dist/sitemap.xml`, confirms `https://yanqing.app/<KEY>.txt` serves the configured key, then POSTs every sitemap URL to `https://api.indexnow.org/indexnow`. It never fails the deploy. Skipped when `INDEXNOW_KEY` is unset.

## Verifying

After a deploy:
- The Actions log shows `IndexNow ping accepted: N URLs (status 200|202)`.
- Bing Webmaster Tools → IndexNow shows the submission count.

## Reference

- IndexNow protocol: https://www.indexnow.org/documentation
- Bing's IndexNow guide: https://www.bing.com/indexnow

