/**
 * File: prerender.mjs
 * Called from: npm run build (via npm run prerender)
 * Purpose: Pre-renders all static routes from the SSR bundle and generates
 *          sitemap.xml, rss.xml and llms*.txt. Enables SEO crawling for SPA pages.
 *          IndexNow is pinged after deploy by scripts/indexnow-ping.mjs.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.resolve(__dirname, '../dist');
const ssrEntryPath = path.resolve(__dirname, '../dist-ssr/entry-server.js');

const template = await readFile(path.join(distDir, 'index.html'), 'utf-8');

let manifest = {};
try {
  manifest = JSON.parse(await readFile(path.join(distDir, '.vite', 'manifest.json'), 'utf-8'));
} catch {
  manifest = {};
}

// Legacy Pre-AI project slugs (rendered by LegacyProjectPage)
const LEGACY_PROJECT_IDS = new Set([
  'global-inventory-dashboard',
  'time-series-forecasting-pre',
  'supplier-review-system',
  'capex-project-tracker',
  'engagement-intake-pre',
]);

// Projects with generic Chat workspace
const CHAT_PROJECT_IDS = new Set([
  'agentic-trade-bot',
  'llm-invoice-processor',
  'ask-my-resume',
  'goggins-gpt',
  'research-gpt',
]);

/** Map a prerendered route URL to the Vite manifest entry keys it needs eagerly. */
function getRouteManifestKeys(route) {
  if (route === '/') return ['components/LandingPageFlow.tsx'];
  if (route === '/consult') return ['components/consulting/ConsultingPage.tsx'];
  if (route === '/meet') return ['components/consulting/MeetPage.tsx'];
  if (route === '/homer') return ['components/homer-lite/HomerLitePage.tsx'];
  if (route === '/supreme-metric') return ['components/SupremeMetricPage.tsx'];
  if (route === '/blog' || route.startsWith('/blog/tag/')) {
    return ['components/blog/BlogIndexPage.tsx'];
  }
  if (route.startsWith('/blog/')) {
    const slug = route.slice('/blog/'.length);
    return ['components/blog/BlogPostPage.tsx', `content/blog/${slug}.mdx`];
  }
  if (route === '/project/agent-to-ui') {
    return ['components/generativeUiDashboard/GenerativeUIPage.tsx'];
  }
  if (route === '/project/ming-engine') {
    return ['components/generativeUiDashboard/MingEnginePage.tsx'];
  }
  if (route === '/project/fortune-agent') {
    return ['components/FortuneAgentIntroRoute.tsx'];
  }
  if (route === '/project/fortune-agent/explore') {
    return ['components/generativeUiDashboard/FortuneAgentHub.tsx'];
  }
  if (route === '/project/fortune-agent/compatibility') {
    return ['components/generativeUiDashboard/FortuneAgentCompatibility.tsx'];
  }
  if (route === '/project/fortune-agent/lucky-day') {
    return ['components/generativeUiDashboard/FortuneAgentLuckyDay.tsx'];
  }
  if (route === '/project/fortune-agent/luck-draw') {
    return ['components/generativeUiDashboard/FortuneAgentLuckDraw.tsx'];
  }
  if (route === '/project/fortune-agent/custom-wish') {
    return ['components/generativeUiDashboard/FortuneAgentCustomWish.tsx'];
  }
  if (route.startsWith('/project/')) {
    const id = route.slice('/project/'.length);
    if (
      id === 'conversational-analytics' ||
      id === 'next-gen-analytics-agent' ||
      id === 'next-gen-analytics-sql'
    ) {
      return [
        'components/ProjectView.tsx',
        'components/conversationalAnalytics/ConversationalAnalyticsPage.tsx',
      ];
    }
    if (id === 'linkedin-photo') {
      return ['components/ProjectView.tsx', 'components/linkedinPhoto/Page.tsx'];
    }
    if (LEGACY_PROJECT_IDS.has(id)) {
      return ['components/ProjectView.tsx', 'components/LegacyProjectPage.tsx'];
    }
    if (CHAT_PROJECT_IDS.has(id)) {
      return ['components/ProjectView.tsx', 'components/Chat.tsx'];
    }
    return ['components/ProjectView.tsx'];
  }
  return [];
}

/** Collect static JS modulepreload and CSS stylesheet links for a route from Vite's manifest. */
function buildRouteAssetTags(route, baseTemplate) {
  const keys = getRouteManifestKeys(route);
  if (!keys.length || !manifest || Object.keys(manifest).length === 0) return '';

  const visited = new Set();
  const jsFiles = new Set();
  const cssFiles = new Set();

  const walk = (key) => {
    if (visited.has(key)) return;
    visited.add(key);
    const chunk = manifest[key];
    if (!chunk) return;
    if (chunk.file && chunk.file.endsWith('.js')) {
      jsFiles.add(chunk.file);
    }
    if (Array.isArray(chunk.css)) {
      for (const css of chunk.css) cssFiles.add(css);
    }
    if (Array.isArray(chunk.imports)) {
      for (const imp of chunk.imports) walk(imp);
    }
  };

  for (const key of keys) walk(key);

  const tags = [];
  for (const css of cssFiles) {
    const href = `/${css}`;
    if (!baseTemplate.includes(href)) {
      tags.push(`<link rel="stylesheet" crossorigin href="${href}">`);
    }
  }
  for (const js of jsFiles) {
    const href = `/${js}`;
    if (!baseTemplate.includes(href)) {
      tags.push(`<link rel="modulepreload" crossorigin href="${href}">`);
    }
  }
  return tags.join('\n  ');
}

const { render, getRoutes, getSitemapEntries, getRssEntries } = await import(pathToFileURL(ssrEntryPath).href);
const { writeRssFeed } = await import(pathToFileURL(path.resolve(__dirname, 'generate-rss.mjs')).href);

const routes = getRoutes();

// SEO dedupe: every prerendered page should have exactly one <title> and
// one <meta name="description">. Two ways they multiply:
//   1. The template ships generic defaults (so the page is meaningful before
//      React hydrates) — Helmet adds the route-specific ones during render.
//   2. Some pages (e.g. /blog) may also pick up sibling <Helmet> tags from
//      other mounted components in the same SSR pass.
// Crawlers (Google in particular) often take the FIRST <title> they see,
// which would mean serving the GENERIC site-wide title for every route —
// a real ranking hit. We strip template defaults, then post-dedupe to keep
// only the LAST (most-specific) tag of each kind.
const stripTemplateSeoDefaults = (tpl) =>
  tpl
    .replace(/\n?\s*<title>[\s\S]*?<\/title>/, '')
    .replace(/\n?\s*<meta\s+name="description"[\s\S]*?\/>/i, '');

/** Keep only the last occurrence of each tag pattern (post-Helmet injection). */
function dedupeHeadTags(html) {
  return html
    .replace(/(<title[^>]*>[\s\S]*?<\/title>)/gi, (m, _tag, offset, full) => {
      // If a later <title> exists, drop this one.
      const remainder = full.slice(offset + m.length);
      return /<title[^>]*>/i.test(remainder) ? '' : m;
    })
    .replace(/(<meta[^>]*name=["']description["'][^>]*\/?>)/gi, (m, _tag, offset, full) => {
      const remainder = full.slice(offset + m.length);
      return /<meta[^>]*name=["']description["'][^>]*\/?>/i.test(remainder) ? '' : m;
    })
    .replace(/(<link[^>]*rel=["']canonical["'][^>]*\/?>)/gi, (m, _tag, offset, full) => {
      const remainder = full.slice(offset + m.length);
      return /<link[^>]*rel=["']canonical["'][^>]*\/?>/i.test(remainder) ? '' : m;
    });
}

// Vite's build emits dist/index.html with <div id="root"> already populated by
// some upstream pre-bake step (likely a vite plugin) — it contains the entire
// landing-page HTML, NOT an empty placeholder. The previous prerender regex
// `<div id="root"><\/div>` therefore never matched, so every prerendered
// route file ended up serving landing-page content in its body. Result:
// crawlers indexed each blog/project URL with the wrong body content.
//
// Fix: replace EVERYTHING between `<div id="root">` and the last `</div>`
// before `</body>` with the route's freshly-rendered SSR output. This is
// robust to whatever the upstream plugin pre-baked.
function replaceRootDivContents(tpl, newInner) {
  const startMarker = '<div id="root">';
  const startIdx = tpl.indexOf(startMarker);
  if (startIdx === -1) {
    // Fallback: try the empty-placeholder pattern in case the upstream
    // behavior changes back to the standard Vite default.
    return tpl.replace(/<div id="root"><\/div>/, `<div id="root">${newInner}</div>`);
  }
  const bodyCloseIdx = tpl.indexOf('</body>', startIdx);
  if (bodyCloseIdx === -1) return tpl;
  // Find the last </div> between root start and </body>; whatever sits between
  // that </div> and </body> (typically just whitespace) is preserved.
  const between = tpl.slice(startIdx, bodyCloseIdx);
  const lastDivCloseRel = between.lastIndexOf('</div>');
  const trailer =
    lastDivCloseRel === -1 ? '' : between.slice(lastDivCloseRel + '</div>'.length);
  return (
    tpl.slice(0, startIdx) +
    `<div id="root">${newInner}</div>` +
    trailer +
    tpl.slice(bodyCloseIdx)
  );
}

for (const route of routes) {
  const { html, headTags } = await render(route);
  const routeAssetTags = buildRouteAssetTags(route, template);

  // Cleaned template per-route (cheap; pure string ops on a ~100-line file).
  const cleanTemplate = headTags ? stripTemplateSeoDefaults(template) : template;

  const injectedHead = [routeAssetTags, headTags].filter(Boolean).join('\n  ');
  const withHead = cleanTemplate.replace('</head>', `${injectedHead}\n</head>`);
  const deduped = dedupeHeadTags(withHead);
  const withAppHtml = replaceRootDivContents(deduped, html);

  // `/consult` -> consult.html (not consult/index.html). Cloudflare Pages then
  // serves the no-slash URL with 200 and 308s `/consult/` -> `/consult`, which
  // matches the canonicals, sitemap and internal links. With route/index.html
  // every canonical URL 308-redirected to its trailing-slash twin.
  const outputRelative = route === '/' ? 'index.html' : `${route.replace(/^\//, '')}.html`;
  const outputPath = path.join(distDir, outputRelative);

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, withAppHtml, 'utf-8');

  console.log(`Prerendered ${route} -> ${outputRelative}`);
}

const { pages, projects } = getSitemapEntries();
const allEntries = [...pages, ...projects];
const repoRoot = path.resolve(__dirname, '..');

// Real lastmod only. Entries without a content date use the last git commit
// touching their source files; if git history is unavailable (shallow clone),
// lastmod is omitted rather than faked with the build date — Google ignores
// lastmod site-wide once it proves unreliable. CI checks out full history.
const gitLastModified = (files) => {
  if (!files?.length) return undefined;
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cI', '--', ...files], {
      cwd: repoRoot,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out || undefined;
  } catch {
    return undefined;
  }
};

const formatDate = (value) => {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString().split('T')[0];
};

const buildUrlEntry = ({ loc, lastModified, sourceFiles, changefreq, priority }) => {
  const lastmod = formatDate(lastModified ?? gitLastModified(sourceFiles));
  const pieces = [`  <url>`, `    <loc>${loc}</loc>`];
  if (lastmod) {
    pieces.push(`    <lastmod>${lastmod}</lastmod>`);
  }

  if (changefreq) {
    pieces.push(`    <changefreq>${changefreq}</changefreq>`);
  }
  if (typeof priority === 'number') {
    pieces.push(`    <priority>${priority.toFixed(2)}</priority>`);
  }

  pieces.push('  </url>');
  return pieces.join('\n');
};

const buildUrlSet = (entries) => [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map(buildUrlEntry),
  '</urlset>',
].join('\n');

const sitemapXml = buildUrlSet(allEntries);

const rootDir = repoRoot;
// Phase A — write only to dist/ (the deploy target). Previously this also wrote to
// public/sitemap.xml, but Vite copies public/* into dist/* before prerender runs,
// which meant the public/ copy was overwritten by us on every build and kept showing
// up as a git diff — the actual drift vector. Source of truth: getSitemapEntries()
// in ssr/entry-server.tsx. Build output: dist/sitemap.xml only.
await writeFile(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');

console.log(`Generated dist/sitemap.xml with ${allEntries.length} URLs`);

// ---- RSS feed (uses the same SSR bundle so post bodies render to HTML once) ----
try {
  const rssEntries = getRssEntries();
  await writeRssFeed(rssEntries, distDir, rootDir);
} catch (err) {
  console.warn('RSS generation failed (continuing build):', err);
}

// ---- llms.txt + llms-full.txt (Phase B) ----
// Build-time generation from PROJECT_DATA + allPosts via getLlmsCorpus().
// Replaces the static public/llms.txt + public/llms-full.txt — those drifted
// every time a new project or post landed. Failure is non-fatal so a body-
// render bug doesn't block the deploy.
try {
  const { writeLlmsArtifacts } = await import(
    pathToFileURL(path.resolve(__dirname, 'generate-llms.mjs')).href
  );
  const { getLlmsCorpus } = await import(pathToFileURL(ssrEntryPath).href);
  const preludePath = path.resolve(__dirname, '..', 'data', 'llms-prelude.md');
  const preludeMd = await readFile(preludePath, 'utf-8');
  const corpus = getLlmsCorpus();
  const sizes = await writeLlmsArtifacts(corpus, preludeMd, distDir);
  console.log(
    `Generated dist/llms.txt (${sizes.shortBytes}b) + dist/llms-full.txt (${sizes.fullBytes}b)`
  );
} catch (err) {
  console.warn('llms.txt generation failed (continuing build):', err);
}

// Search-engine sitemap pings were removed: Google retired /ping in 2023 and
// Bing's endpoint is gone. Discovery runs via robots.txt Sitemap:, Search
// Console / Bing Webmaster, and IndexNow (scripts/indexnow-ping.mjs, run by
// the deploy workflow after the new build is live).
