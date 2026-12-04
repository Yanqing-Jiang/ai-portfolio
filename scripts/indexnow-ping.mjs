#!/usr/bin/env node
/**
 * File: indexnow-ping.mjs
 * Called from: .github/workflows/deploy.yml, after `wrangler pages deploy`.
 * Purpose: Submit every sitemap URL to IndexNow (Bing, Copilot, DuckDuckGo,
 *          Yandex, Seznam, Naver) once the new build is live.
 *
 * Needs INDEXNOW_KEY in the environment; the matching key file must be served
 * at https://yanqing.app/<key>.txt (it lives in public/). The script first
 * confirms the live key file matches, so a missing or stale file never sends a
 * request that IndexNow would reject. Never fails the deploy: errors only log.
 *
 * Usage: INDEXNOW_KEY=... node scripts/indexnow-ping.mjs [dist/sitemap.xml]
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sitemapPath = process.argv[2] ?? path.resolve(__dirname, '../dist/sitemap.xml');
const key = process.env.INDEXNOW_KEY?.trim();

const main = async () => {
  if (!key) {
    console.log('IndexNow ping skipped (INDEXNOW_KEY not set).');
    return;
  }
  const xml = await readFile(sitemapPath, 'utf-8');
  const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  if (urlList.length === 0) {
    console.warn('IndexNow ping skipped: no <loc> entries in sitemap.');
    return;
  }
  const origin = new URL(urlList[0]).origin;
  const keyLocation = `${origin}/${key}.txt`;

  // Pages deploys propagate within seconds, but retry briefly to be safe.
  let live = '';
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    try {
      const res = await fetch(keyLocation, { headers: { 'cache-control': 'no-cache' } });
      live = res.ok ? (await res.text()).trim() : '';
    } catch {
      live = '';
    }
    if (live === key) break;
    await new Promise((resolve) => setTimeout(resolve, 10_000));
  }
  if (live !== key) {
    console.warn(`IndexNow ping skipped: ${keyLocation} does not serve the configured key.`);
    return;
  }

  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(origin).host, key, keyLocation, urlList }),
  });
  // 200 = accepted, 202 = accepted pending key validation.
  if (response.status === 200 || response.status === 202) {
    console.log(`IndexNow ping accepted: ${urlList.length} URLs (status ${response.status}).`);
  } else {
    console.warn(`IndexNow ping returned ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }
};

main().catch((err) => console.warn('IndexNow ping failed:', err));
