#!/usr/bin/env node
/**
 * site-watch.mjs — deterministic yanqing.app health sweep (no LLM, no npm dependencies).
 *
 * Writes <out>/findings.json covering:
 *   - every sitemap URL: status, redirect hops, canonical, title/description length, H1,
 *     prerendered word count, robots meta, JSON-LD parse validity
 *   - broken internal links and llms.txt links
 *   - robots.txt policy and HTTP status per AI user agent
 *   - soft-404 probes
 *   - page and asset weight (+ PageSpeed Insights when PSI_API_KEY is set)
 *   - backend /health and demo discovery endpoints (+ CORS preflights)
 *   - model drift: model IDs in backend/ (and scripts/) vs provider model lists
 *   - optional production log/DB counts passed in via --prod-logs
 * and diffs against --previous findings.json (new / regressions / resolved).
 *
 * Usage:
 *   node scripts/site-watch.mjs --out DIR [--previous FILE] [--prod-logs FILE]
 *        [--base https://yanqing.app] [--api https://portfolio-api.yanqing.app]
 *        [--repo PATH] [--env-file PATH] [--skip models,psi,...]
 *
 * Secrets: provider keys are read from --env-file (default <repo>/backend/.env.production)
 * and PSI_API_KEY from the environment. They are sent only in request headers (or the PSI
 * query string) and are redacted from every error string written to findings.json.
 */
import { request as httpsRequest } from "node:https";
import { request as httpRequest } from "node:http";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const SCRIPT_VERSION = 1;
const UA = "yanqing-app-site-watch/1.0 (+https://yanqing.app)";
const SEVERITY_RANK = { info: 0, low: 1, medium: 2, high: 3, critical: 4 };

// ---------------------------------------------------------------- args
function parseArgs(argv) {
  const out = { skip: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === "--out") out.out = next();
    else if (a === "--previous") out.previous = next();
    else if (a === "--prod-logs") out.prodLogs = next();
    else if (a === "--base") out.base = next();
    else if (a === "--api") out.api = next();
    else if (a === "--repo") out.repo = next();
    else if (a === "--env-file") out.envFile = next();
    else if (a === "--skip") next().split(",").filter(Boolean).forEach((s) => out.skip.add(s.trim()));
    else if (a === "--help" || a === "-h") out.help = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
if (args.help || !args.out) {
  console.log("usage: node scripts/site-watch.mjs --out DIR [--previous FILE] [--prod-logs FILE] [--base URL] [--api URL] [--repo PATH] [--env-file PATH] [--skip pages,links,robots,soft404,weight,psi,api,models]");
  process.exit(args.help ? 0 : 2);
}
const BASE = (args.base ?? "https://yanqing.app").replace(/\/$/, "");
const API = (args.api ?? "https://portfolio-api.yanqing.app").replace(/\/$/, "");
const REPO = resolve(args.repo ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
const ENV_FILE = args.envFile ?? join(REPO, "backend/.env.production");
const BASE_HOST = new URL(BASE).host;

// ---------------------------------------------------------------- secrets / redaction
function readEnvFile(path) {
  const env = {};
  if (!existsSync(path)) return env;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[m[1]] = v;
  }
  return env;
}
const providerEnv = args.skip.has("models") ? {} : readEnvFile(ENV_FILE);
const SECRETS = [
  providerEnv.CLAUDE_API_KEY, providerEnv.ANTHROPIC_API_KEY, providerEnv.OPENAI_API_KEY,
  providerEnv.GEMINI_API_KEY, providerEnv.GOOGLE_API_KEY, process.env.PSI_API_KEY,
].filter((s) => typeof s === "string" && s.length >= 8);
function redact(text) {
  let s = String(text ?? "");
  for (const secret of SECRETS) s = s.split(secret).join("[redacted]");
  return s.replace(/([?&]key=)[^&\s"]+/g, "$1[redacted]").slice(0, 400);
}

// ---------------------------------------------------------------- http
function decodeBody(buf, encoding) {
  try {
    if (encoding === "br") return brotliDecompressSync(buf);
    if (encoding === "gzip") return gunzipSync(buf);
    if (encoding === "deflate") return inflateSync(buf);
  } catch { /* fall through */ }
  return buf;
}

/** One HTTP request without following redirects. Counts raw (on-the-wire body) bytes. */
function rawRequest(url, { method = "GET", headers = {}, timeout = 20000, body, maxBytes = 40 * 1024 * 1024 } = {}) {
  return new Promise((resolvePromise) => {
    let u;
    try { u = new URL(url); } catch (e) { resolvePromise({ url, status: 0, error: `bad url: ${e.message}`, headers: {}, rawBytes: 0, body: Buffer.alloc(0) }); return; }
    const fn = u.protocol === "http:" ? httpRequest : httpsRequest;
    const started = Date.now();
    const req = fn(u, { method, headers: { "user-agent": UA, "accept-encoding": "br, gzip", ...headers }, timeout }, (res) => {
      const chunks = [];
      let size = 0;
      res.on("data", (c) => {
        size += c.length;
        if (size <= maxBytes) chunks.push(c);
        else res.destroy();
      });
      const done = () => {
        const raw = Buffer.concat(chunks);
        resolvePromise({
          url, status: res.statusCode ?? 0, headers: res.headers, rawBytes: size, ms: Date.now() - started,
          body: decodeBody(raw, res.headers["content-encoding"]), truncated: size > maxBytes,
        });
      };
      res.on("end", done);
      res.on("close", done);
      res.on("error", done);
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (e) => resolvePromise({ url, status: 0, error: redact(e.message), headers: {}, rawBytes: 0, ms: Date.now() - started, body: Buffer.alloc(0) }));
    if (body) req.write(body);
    req.end();
  });
}

/** Follow redirects manually (max 6 hops) and keep the hop chain. */
async function follow(url, opts = {}) {
  const hops = [];
  let current = url;
  for (let i = 0; i < 7; i++) {
    const res = await rawRequest(current, opts);
    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      const next = new URL(res.headers.location, current).toString();
      hops.push({ from: current, status: res.status, to: next });
      current = next;
      continue;
    }
    return { ...res, hops, finalUrl: current };
  }
  return { url, status: 0, error: "too many redirects", hops, finalUrl: current, headers: {}, rawBytes: 0, body: Buffer.alloc(0) };
}

async function pool(items, size, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      try { results[i] = await fn(items[i], i); } catch (e) { results[i] = { error: redact(e.message) }; }
    }
  }));
  return results;
}

async function jsonRequest(url, opts = {}) {
  const res = await rawRequest(url, { ...opts, headers: { accept: "application/json", ...(opts.headers ?? {}) } });
  let json = null;
  try { json = JSON.parse(res.body.toString("utf8")); } catch { /* not json */ }
  return { status: res.status, json, error: res.error, ms: res.ms };
}

// ---------------------------------------------------------------- html helpers
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'", mdash: "—", ndash: "–", middot: "·", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…" };
function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}
function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? decodeEntities(m[2] ?? m[3] ?? m[4] ?? "") : null;
}
function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => m[0]);
}
function textOf(fragment) {
  return decodeEntities(fragment.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}
function visibleText(html) {
  const body = html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  return textOf(body
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|template|svg)\b[\s\S]*?<\/\1>/gi, " "));
}
function wordCount(text) {
  const latin = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) ?? [];
  const cjk = text.match(/[㐀-鿿]/g) ?? [];
  return latin.length + cjk.length; // CJK counted per character (latin regex also eats CJK runs as one token; acceptable approximation)
}
function parsePage(html) {
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? html;
  const title = textOf(head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const metas = tags(html, "meta");
  const metaBy = (key, val) => metas.find((t) => (attr(t, key) ?? "").toLowerCase() === val);
  const description = attr(metaBy("name", "description") ?? "", "content");
  const robots = attr(metaBy("name", "robots") ?? "", "content");
  const linkTags = tags(html, "link");
  const canonicalTag = linkTags.find((t) => (attr(t, "rel") ?? "").toLowerCase().split(/\s+/).includes("canonical"));
  const canonical = canonicalTag ? attr(canonicalTag, "href") : null;
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => textOf(m[1]));
  const jsonld = [...html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => {
    try {
      const data = JSON.parse(m[1]);
      const types = [];
      const walk = (node) => {
        if (Array.isArray(node)) return node.forEach(walk);
        if (node && typeof node === "object") {
          if (node["@type"]) types.push(...[].concat(node["@type"]));
          if (node["@graph"]) walk(node["@graph"]);
        }
      };
      walk(data);
      return { ok: true, types };
    } catch (e) {
      return { ok: false, error: e.message.slice(0, 160) };
    }
  });
  const anchors = tags(html, "a").map((t) => attr(t, "href")).filter(Boolean);
  const text = visibleText(html);
  return { title, description, robots, canonical, h1s, jsonld, anchors, words: wordCount(text), text };
}

function pathOf(url) {
  try { const u = new URL(url); return u.pathname + (u.search || ""); } catch { return url; }
}
/** Normalise hashed build asset names so ids survive rebuilds: index-CoCv3Gqy.js -> index.js */
function stableAssetPath(url) {
  return pathOf(url).replace(/[-.][A-Za-z0-9_]{8,}(?=\.[a-z0-9]+$)/i, "");
}
function normalizeInternal(href, pageUrl) {
  if (!href || /^(mailto:|tel:|javascript:|data:|#)/i.test(href)) return null;
  let u;
  try { u = new URL(href, pageUrl); } catch { return null; }
  if (u.host !== BASE_HOST || !/^https?:$/.test(u.protocol)) return null;
  u.hash = "";
  return u.toString();
}

// ---------------------------------------------------------------- findings
const findings = [];
const errors = [];
function add(f) {
  if (!SEVERITY_RANK.hasOwnProperty(f.severity)) throw new Error(`bad severity ${f.severity}`);
  if (findings.some((x) => x.id === f.id)) return;
  findings.push({ files: [], ...f });
}
function fail(stage, e) {
  errors.push({ stage, error: redact(e?.message ?? e) });
}

const FIX = {
  redirect: { fix: "Serve sitemap/canonical URLs directly with 200 (prerender writes route.html, or emit trailing-slash URLs everywhere).", files: ["scripts/prerender.mjs", "ssr/entry-server.tsx", "constants/seo.ts"] },
  canonical: { fix: "Make the canonical tag equal the final 200 URL listed in the sitemap.", files: ["ssr/entry-server.tsx", "constants/seo.ts", "components/ProjectHelmet.tsx"] },
  title: { fix: "Keep <title> between 15 and 60 characters.", files: ["constants/seo.ts", "components/ProjectHelmet.tsx", "components/blog/BlogHelmet.tsx"] },
  description: { fix: "Keep meta description between 50 and 160 characters.", files: ["constants/seo.ts", "components/ProjectHelmet.tsx", "components/blog/BlogHelmet.tsx"] },
  h1: { fix: "Render exactly one server-side <h1> per page.", files: ["ssr/entry-server.tsx"] },
  thin: { fix: "Prerender real content (case study, FAQ, related posts) into the page HTML.", files: ["components/ProjectView.tsx", "constants.ts", "types.ts"] },
  jsonld: { fix: "Fix the JSON-LD block so it parses as JSON.", files: ["constants/structuredData.ts", "constants/seo.ts"] },
  noindex: { fix: "Remove noindex from sitemap URLs or drop them from the sitemap.", files: ["ssr/entry-server.tsx"] },
  status: { fix: "Restore the page or remove it from the sitemap.", files: ["ssr/entry-server.tsx", "public/_redirects"] },
  brokenLink: { fix: "Fix or remove the link, or add a 301 in public/_redirects.", files: ["public/_redirects", "constants.ts"] },
  llms: { fix: "Regenerate llms.txt with live URLs.", files: ["scripts/generate-llms.mjs", "data/llms-prelude.md"] },
  robots: { fix: "Align robots.txt with decision 12 (allow GPTBot, ClaudeBot, CCBot; unblock Google-Extended).", files: ["public/robots.txt", "robots.txt"] },
  soft404: { fix: "Return a real 404 (404.html with noindex) instead of the SPA catch-all; 301 /portfolio/* to /project/*, 410 /book/*.", files: ["public/_redirects", "public/404.html"] },
  weight: { fix: "Stop preloading heavy chunks on every page, convert GIFs to MP4/WebP, lazy-load fonts.", files: ["vite.config.ts", "index.html", "components/LandingPageFlow.tsx"] },
  cache: { fix: "Add public/_headers with `Cache-Control: public, max-age=31536000, immutable` for /assets/*.", files: ["public/_headers"] },
  api: { fix: "Check the backend container and route on Omarchy (read-only first: docker ps / docker logs).", files: ["backend/main.py"] },
};

// ---------------------------------------------------------------- 1. sitemap + pages
const pages = [];
let sitemapUrls = [];
async function loadSitemap() {
  const res = await follow(`${BASE}/sitemap.xml`);
  if (res.status !== 200) {
    add({ id: "sitemap:unreachable", category: "seo", severity: "critical", title: "sitemap.xml is unreachable", detail: `status ${res.status}${res.error ? ` (${res.error})` : ""}`, fix: "Restore sitemap generation in the prerender step.", files: ["ssr/entry-server.tsx", "scripts/prerender.mjs"] });
    return [];
  }
  const xml = res.body.toString("utf8");
  let locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => decodeEntities(m[1]));
  if (/<sitemapindex\b/i.test(xml)) {
    const nested = await pool(locs, 3, async (loc) => {
      const r = await follow(loc);
      return [...r.body.toString("utf8").matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => decodeEntities(m[1]));
    });
    locs = nested.flat();
  }
  return [...new Set(locs)];
}

async function crawlPage(url) {
  const res = await follow(url, { headers: { accept: "text/html" } });
  const html = res.body.toString("utf8");
  const parsed = /html/i.test(res.headers["content-type"] ?? "") || /<html/i.test(html) ? parsePage(html) : null;
  return { url, res, html, parsed };
}

async function checkPages() {
  sitemapUrls = await loadSitemap();
  const crawled = await pool(sitemapUrls, 4, crawlPage);
  for (const { url, res, parsed, html } of crawled) {
    const path = pathOf(url);
    const p = parsed ?? {};
    let canonicalStatus = null;
    if (p.canonical) {
      const abs = new URL(p.canonical, url).toString();
      if (abs !== url && abs !== res.finalUrl) {
        const c = await follow(abs);
        canonicalStatus = { url: abs, status: c.status, hops: c.hops.length };
      } else {
        canonicalStatus = { url: abs, status: abs === url ? res.status : 200, hops: abs === url ? res.hops.length : 0 };
      }
    }
    const row = {
      path, url, status: res.status, final_url: res.finalUrl, hops: res.hops.map((h) => ({ status: h.status, to: pathOf(h.to) })),
      bytes: res.rawBytes, ms: res.ms, title: p.title ?? null, title_len: p.title?.length ?? 0,
      description_len: p.description?.length ?? 0, canonical: p.canonical ?? null, canonical_status: canonicalStatus,
      robots: p.robots ?? null, h1_count: p.h1s?.length ?? 0, h1: p.h1s?.[0]?.slice(0, 120) ?? null, words: p.words ?? 0,
      jsonld: (p.jsonld ?? []).map((j) => (j.ok ? { ok: true, types: j.types } : { ok: false, error: j.error })),
      internal_links: 0,
    };
    pages.push({ row, parsed, html, finalUrl: res.finalUrl });
    if (res.status !== 200) {
      add({ id: `page:${path}:status`, category: "seo", severity: "high", title: `Sitemap URL ${path} returns ${res.status || "error"}`, detail: res.error ?? `final ${pathOf(res.finalUrl)} ${res.status}`, ...FIX.status });
      continue;
    }
    if (res.hops.length) {
      const canonIsSelf = p.canonical && new URL(p.canonical, url).toString() === url;
      add({ id: `page:${path}:redirect`, category: "seo", severity: "medium", title: `Sitemap URL ${path} redirects (${res.hops.map((h) => h.status).join("→")}) to ${pathOf(res.finalUrl)}${canonIsSelf ? "; canonical points at the redirecting URL" : ""}`, detail: `${res.hops.length} hop(s)`, ...FIX.redirect });
    }
    if (!p.canonical) {
      add({ id: `page:${path}:canonical-missing`, category: "seo", severity: "medium", title: `${path} has no canonical tag`, ...FIX.canonical });
    } else if (canonicalStatus && (canonicalStatus.status !== 200 || canonicalStatus.hops > 0) && !(canonicalStatus.url === url && res.hops.length)) {
      // (When the canonical is the sitemap URL itself, the redirect finding above already covers it.)
      add({ id: `page:${path}:canonical-not-200`, category: "seo", severity: "medium", title: `${path} canonical ${pathOf(canonicalStatus.url)} is not a direct 200 (${canonicalStatus.hops} hop(s), status ${canonicalStatus.status})`, ...FIX.canonical });
    } else if (canonicalStatus && pathOf(canonicalStatus.url) !== pathOf(res.finalUrl) && pathOf(canonicalStatus.url) !== path) {
      add({ id: `page:${path}:canonical-elsewhere`, category: "seo", severity: "low", title: `${path} canonicalises to ${pathOf(canonicalStatus.url)}`, detail: "Fine if intentional (duplicate consolidation); otherwise drop the URL from the sitemap.", ...FIX.canonical });
    }
    if (p.robots && /noindex/i.test(p.robots)) {
      add({ id: `page:${path}:noindex`, category: "seo", severity: "high", title: `${path} is in the sitemap but marked noindex`, ...FIX.noindex });
    }
    if (!p.title || p.title.length > 60 || p.title.length < 15) {
      add({ id: `page:${path}:title-length`, category: "seo", severity: "low", title: `${path} title length ${p.title?.length ?? 0} (target 15-60)`, detail: p.title?.slice(0, 120), ...FIX.title });
    }
    if (!p.description || p.description.length > 160 || p.description.length < 50) {
      add({ id: `page:${path}:description-length`, category: "seo", severity: "low", title: `${path} meta description length ${p.description?.length ?? 0} (target 50-160)`, ...FIX.description });
    }
    if ((p.h1s?.length ?? 0) !== 1) {
      add({ id: `page:${path}:h1`, category: "seo", severity: (p.h1s?.length ?? 0) === 0 ? "medium" : "low", title: `${path} has ${p.h1s?.length ?? 0} H1 elements`, ...FIX.h1 });
    }
    if ((p.words ?? 0) < 200) {
      add({ id: `page:${path}:thin`, category: "content", severity: (p.words ?? 0) < 50 ? "medium" : "low", title: `${path} prerenders only ${p.words ?? 0} words`, ...FIX.thin });
    }
    (p.jsonld ?? []).forEach((j, i) => {
      if (!j.ok) add({ id: `page:${path}:jsonld-invalid:${i}`, category: "seo", severity: "high", title: `${path} JSON-LD block ${i + 1} does not parse`, detail: j.error, ...FIX.jsonld });
    });
  }
}

// ---------------------------------------------------------------- 2. links (internal + llms.txt)
const linkReport = { checked: 0, broken: [], redirecting: 0, llms: { status: null, links: 0, broken: [], redirecting: 0 }, llms_full: null };
async function checkLinks() {
  const sources = new Map(); // url -> Set(source path)
  for (const { parsed, finalUrl, row } of pages) {
    if (!parsed) continue;
    const internal = parsed.anchors.map((h) => normalizeInternal(h, finalUrl)).filter(Boolean);
    row.internal_links = new Set(internal).size;
    for (const l of internal) {
      if (!sources.has(l)) sources.set(l, new Set());
      sources.get(l).add(row.path);
    }
  }
  const llms = await follow(`${BASE}/llms.txt`);
  linkReport.llms.status = llms.status;
  const llmsLinks = new Set();
  if (llms.status !== 200) {
    add({ id: "llms:unreachable", category: "geo", severity: "high", title: `/llms.txt returns ${llms.status}`, ...FIX.llms });
  } else {
    const text = llms.body.toString("utf8");
    for (const m of text.matchAll(/https?:\/\/[^\s)\]>"'`]+/g)) {
      const u = normalizeInternal(m[0].replace(/[.,;:]+$/, ""), BASE);
      if (u) llmsLinks.add(u);
    }
    linkReport.llms.links = llmsLinks.size;
  }
  const full = await rawRequest(`${BASE}/llms-full.txt`, { method: "HEAD" });
  linkReport.llms_full = full.status;
  if (full.status !== 200) add({ id: "llms-full:unreachable", category: "geo", severity: "medium", title: `/llms-full.txt returns ${full.status}`, ...FIX.llms });

  const all = [...new Set([...sources.keys(), ...llmsLinks])].slice(0, 400);
  const crawledFinal = new Map(pages.map((p) => [p.row.url, p.row]));
  const results = await pool(all, 6, async (u) => {
    const known = crawledFinal.get(u);
    if (known) return { u, status: known.status, hops: known.hops.length };
    let r = await follow(u, { method: "HEAD" });
    if (r.status === 405 || r.status === 0) r = await follow(u);
    return { u, status: r.status, hops: r.hops.length, error: r.error };
  });
  linkReport.checked = results.length;
  const redirectingInternal = [];
  const redirectingLlms = [];
  for (const r of results) {
    const path = pathOf(r.u);
    const fromPages = [...(sources.get(r.u) ?? [])];
    const inLlms = llmsLinks.has(r.u);
    if (path.startsWith("/cdn-cgi/l/email-protection")) {
      // Cloudflare Email Obfuscation rewrites mailto: links into a JS-decoded /cdn-cgi/ URL: fetch-only agents never see the address.
      add({ id: "link:cloudflare-email-obfuscation", category: "geo", severity: "medium", title: "Cloudflare Email Obfuscation hides the mailto: link from crawlers and agents", detail: `rewritten on ${fromPages.slice(0, 5).join(", ")}`, fix: "Turn off Scrape Shield > Email Address Obfuscation for yanqing.app, or wrap the address in <!--email_off--> ... <!--/email_off-->.", files: ["components/consulting/ConsultingPage.tsx"] });
      continue;
    }
    if (r.status >= 400 || r.status === 0) {
      if (fromPages.length) {
        linkReport.broken.push({ path, status: r.status, sources: fromPages.slice(0, 5) });
        add({ id: `link:${path}:broken`, category: "seo", severity: "high", title: `Internal link ${path} returns ${r.status || "error"}`, detail: `linked from ${fromPages.slice(0, 5).join(", ")}${fromPages.length > 5 ? ` (+${fromPages.length - 5})` : ""}`, ...FIX.brokenLink });
      }
      if (inLlms) {
        linkReport.llms.broken.push({ path, status: r.status });
        add({ id: `llms:${path}:broken`, category: "geo", severity: "high", title: `llms.txt link ${path} returns ${r.status || "error"}`, ...FIX.llms });
      }
    } else if (r.hops > 0) {
      if (fromPages.length) redirectingInternal.push(path);
      if (inLlms) redirectingLlms.push(path);
    }
  }
  linkReport.redirecting = redirectingInternal.length;
  linkReport.llms.redirecting = redirectingLlms.length;
  if (redirectingInternal.length) add({ id: "links:internal-redirects", category: "seo", severity: "low", title: `${redirectingInternal.length} internal link target(s) redirect`, detail: redirectingInternal.slice(0, 8).join(", "), ...FIX.redirect });
  if (redirectingLlms.length) add({ id: "llms:redirecting-links", category: "geo", severity: "low", title: `${redirectingLlms.length} llms.txt link(s) redirect`, detail: redirectingLlms.slice(0, 8).join(", "), ...FIX.llms });
}

// ---------------------------------------------------------------- 3. robots.txt + AI user agents
const AI_AGENTS = [
  { token: "GPTBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot", expectAllowed: true, severity: "medium" },
  { token: "OAI-SearchBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.3; +https://openai.com/searchbot", expectAllowed: true, severity: "high" },
  { token: "ClaudeBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)", expectAllowed: true, severity: "medium" },
  { token: "PerplexityBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)", expectAllowed: true, severity: "high" },
  // Google-Extended is a robots.txt token only; Google fetches with Googlebot, so the HTTP probe uses that UA.
  { token: "Google-Extended", ua: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", expectAllowed: true, severity: "medium", tokenOnly: true },
  { token: "CCBot", ua: "CCBot/2.0 (https://commoncrawl.org/faq/)", expectAllowed: true, severity: "medium" },
  { token: "Googlebot", ua: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", expectAllowed: true, severity: "critical" },
  { token: "bingbot", ua: "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)", expectAllowed: true, severity: "high" },
];
function parseRobots(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (!lastWasAgent || !current) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (current && (key === "allow" || key === "disallow")) current.rules.push({ allow: key === "allow", path: value });
    }
  }
  return groups;
}
function robotsAllows(groups, token, path) {
  const t = token.toLowerCase();
  let matched = groups.filter((g) => g.agents.includes(t));
  if (!matched.length) matched = groups.filter((g) => g.agents.includes("*"));
  const rules = matched.flatMap((g) => g.rules).filter((r) => r.path !== "" || !r.allow);
  let best = null;
  for (const r of rules) {
    if (r.path === "") continue; // empty Disallow = allow all
    const pattern = "^" + r.path.replace(/[.+?^${}()|[\]\\]/g, (c) => (c === "$" ? "$" : `\\${c}`)).replace(/\*/g, ".*");
    const re = new RegExp(r.path.endsWith("$") ? pattern : pattern);
    if (re.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return { allowed: best ? best.allow : true, group: matched.length ? matched[0].agents.join(",") : "(none)", rule: best ? `${best.allow ? "Allow" : "Disallow"}: ${best.path}` : null };
}
const robotsReport = { status: null, agents: [] };
async function checkRobots() {
  const res = await follow(`${BASE}/robots.txt`);
  robotsReport.status = res.status;
  const text = res.status === 200 ? res.body.toString("utf8") : "";
  if (res.status !== 200) add({ id: "robots:unreachable", category: "geo", severity: "high", title: `/robots.txt returns ${res.status}`, ...FIX.robots });
  robotsReport.has_sitemap_line = /^\s*sitemap\s*:/im.test(text);
  if (res.status === 200 && !robotsReport.has_sitemap_line) add({ id: "robots:no-sitemap", category: "seo", severity: "low", title: "robots.txt has no Sitemap: line", ...FIX.robots });
  const groups = parseRobots(text);
  const httpResults = await pool(AI_AGENTS, 4, async (a) => {
    const r = await follow(`${BASE}/`, { headers: { "user-agent": a.ua, accept: "text/html" } });
    return { status: r.status, bytes: r.body.length };
  });
  AI_AGENTS.forEach((a, i) => {
    const policy = robotsAllows(groups, a.token, "/");
    const blog = robotsAllows(groups, a.token, "/blog/");
    const http = httpResults[i];
    robotsReport.agents.push({ token: a.token, robots_allows_root: policy.allowed, robots_allows_blog: blog.allowed, matched_group: policy.group, rule: policy.rule, http_status: http.status, token_only: !!a.tokenOnly });
    if (a.expectAllowed && !policy.allowed) {
      add({ id: `robots:${a.token}:disallowed`, category: "geo", severity: a.severity, title: `robots.txt disallows ${a.token}`, detail: `${policy.rule} (group ${policy.group}); decision 12 wants it allowed`, ...FIX.robots });
    }
    if (http.status !== 200) {
      add({ id: `ua:${a.token}:http`, category: "geo", severity: "high", title: `${a.token} user agent gets HTTP ${http.status} on /`, detail: "Check Cloudflare bot rules / AI Crawl Control.", fix: "Allow the crawler in Cloudflare Security > Bots (AI Crawl Control).", files: [] });
    }
  });
}

// ---------------------------------------------------------------- 4. soft-404 probes
const SOFT404_PROBES = [
  { name: "random", path: "/site-watch-probe-missing-page" },
  { name: "blog-missing", path: "/blog/site-watch-probe-missing-post" },
  { name: "project-missing", path: "/project/site-watch-probe-missing" },
  { name: "legacy-portfolio", path: "/portfolio/global-inventory-dashboard", allowRedirectTo: /^\/project\// },
  { name: "legacy-book", path: "/book/site-watch-probe" },
];
const soft404Report = [];
async function checkSoft404() {
  const home = pages.find((p) => p.row.path === "/");
  const homeTitle = home?.parsed?.title ?? null;
  for (const probe of SOFT404_PROBES) {
    const r = await follow(`${BASE}${probe.path}`, { headers: { accept: "text/html" } });
    const parsed = r.status === 200 ? parsePage(r.body.toString("utf8")) : null;
    const finalPath = pathOf(r.finalUrl);
    const noindex = !!parsed?.robots && /noindex/i.test(parsed.robots);
    const servesHome = !!parsed && !!homeTitle && parsed.title === homeTitle;
    const okRedirect = probe.allowRedirectTo && r.hops.length > 0 && r.hops.every((h) => h.status === 301 || h.status === 308) && probe.allowRedirectTo.test(finalPath) && r.status === 200;
    const soft = r.status === 200 && !okRedirect;
    soft404Report.push({ name: probe.name, path: probe.path, status: r.status, hops: r.hops.map((h) => h.status), final_path: finalPath, noindex, serves_home: servesHome, soft_404: soft });
    if (soft) {
      add({ id: `soft404:${probe.name}`, category: "seo", severity: noindex ? "low" : "high", title: `${probe.path} returns 200${servesHome ? " with the home page" : ""}${noindex ? " (noindex)" : ""} instead of 404/410${probe.allowRedirectTo ? "/301" : ""}`, ...FIX.soft404 });
    }
  }
}

// ---------------------------------------------------------------- 5. weight + caching (+ PSI)
const weightReport = { pages: [], heavy_assets: [], psi: null };
function assetUrls(html, pageUrl) {
  const urls = [];
  const push = (u, kind) => { if (!u || u.startsWith("data:")) return; try { urls.push({ url: new URL(u, pageUrl).toString(), kind }); } catch { /* ignore */ } };
  for (const t of tags(html, "script")) push(attr(t, "src"), "js");
  for (const t of tags(html, "link")) {
    const rel = (attr(t, "rel") ?? "").toLowerCase();
    const as = (attr(t, "as") ?? "").toLowerCase();
    if (rel.includes("stylesheet")) push(attr(t, "href"), "css");
    else if (rel.includes("modulepreload")) push(attr(t, "href"), "js");
    else if (rel.includes("preload")) push(attr(t, "href"), as === "script" ? "js" : as === "style" ? "css" : as === "font" ? "font" : as === "image" ? "image" : "other");
  }
  for (const t of tags(html, "img")) push(attr(t, "src"), "image");
  for (const t of tags(html, "video")) { push(attr(t, "src"), "media"); push(attr(t, "poster"), "image"); }
  for (const t of tags(html, "source")) push(attr(t, "src"), "media");
  const seen = new Set();
  return urls.filter((u) => (seen.has(u.url) ? false : seen.add(u.url)));
}
const assetCache = new Map();
async function measureAsset(url) {
  if (assetCache.has(url)) return assetCache.get(url);
  const p = (async () => {
    const head = await rawRequest(url, { method: "HEAD" });
    const len = Number(head.headers["content-length"]);
    const encoded = !!head.headers["content-encoding"];
    if (head.status === 200 && Number.isFinite(len) && len > 0 && !encoded) {
      return { status: head.status, bytes: len, cache: head.headers["cache-control"] ?? null };
    }
    const get = await rawRequest(url);
    return { status: get.status, bytes: get.rawBytes, cache: get.headers["cache-control"] ?? null };
  })();
  assetCache.set(url, p);
  return p;
}
async function checkWeight() {
  const pick = (pred) => pages.find((p) => p.row.status === 200 && pred(p.row.path));
  const targets = [pick((p) => p === "/"), pick((p) => p.startsWith("/consult")), pick((p) => p.startsWith("/project/")), pick((p) => /^\/blog\/.+/.test(p))].filter(Boolean);
  const notImmutable = new Set();
  for (const page of targets) {
    const assets = assetUrls(page.html, page.finalUrl);
    const measured = await pool(assets, 6, async (a) => ({ ...a, ...(await measureAsset(a.url)) }));
    const byKind = {};
    let total = page.row.bytes;
    for (const m of measured) {
      byKind[m.kind] = (byKind[m.kind] ?? 0) + (m.bytes || 0);
      total += m.bytes || 0;
      const sameOrigin = new URL(m.url).host === BASE_HOST;
      if (sameOrigin && pathOf(m.url).startsWith("/assets/") && !(/immutable/.test(m.cache ?? "") || Number((m.cache ?? "").match(/max-age=(\d+)/)?.[1] ?? 0) >= 31536000)) notImmutable.add(stableAssetPath(m.url));
      if (m.bytes > 1024 * 1024 && !weightReport.heavy_assets.some((h) => h.url === m.url)) {
        weightReport.heavy_assets.push({ url: pathOf(m.url), kind: m.kind, kb: Math.round(m.bytes / 1024), page: page.row.path });
        add({ id: `asset:${stableAssetPath(m.url)}:heavy`, category: "performance", severity: m.bytes > 5 * 1024 * 1024 ? "high" : "medium", title: `${m.kind} asset ${pathOf(m.url)} is ${(m.bytes / 1048576).toFixed(1)} MB (on ${page.row.path})`, ...FIX.weight });
      }
    }
    const entry = { path: page.row.path, total_kb: Math.round(total / 1024), html_kb: Math.round(page.row.bytes / 1024), assets: measured.length, by_kind_kb: Object.fromEntries(Object.entries(byKind).map(([k, v]) => [k, Math.round(v / 1024)])) };
    weightReport.pages.push(entry);
    if (total > 3 * 1024 * 1024) add({ id: `weight:${page.row.path}:total`, category: "performance", severity: total > 15 * 1024 * 1024 ? "high" : "medium", title: `${page.row.path} transfers ${(total / 1048576).toFixed(1)} MB on first load (${measured.length} assets)`, ...FIX.weight });
    if ((byKind.js ?? 0) > 400 * 1024) add({ id: `weight:${page.row.path}:js`, category: "performance", severity: "medium", title: `${page.row.path} loads ${Math.round(byKind.js / 1024)} KB of compressed JS`, ...FIX.weight });
  }
  if (notImmutable.size) add({ id: "cache:assets-not-immutable", category: "performance", severity: "low", title: `${notImmutable.size} hashed /assets/* file(s) lack a 1-year immutable Cache-Control`, detail: [...notImmutable].slice(0, 5).join(", "), ...FIX.cache });
}
async function checkPsi() {
  const key = process.env.PSI_API_KEY;
  if (!key) { weightReport.psi = { status: "skipped", reason: "PSI_API_KEY not set" }; return; }
  const targets = ["/", sitemapUrls.map(pathOf).find((p) => p.startsWith("/consult")), sitemapUrls.map(pathOf).find((p) => /^\/blog\/.+/.test(p))].filter(Boolean);
  const results = [];
  for (const path of targets) {
    const target = pages.find((p) => p.row.path === path)?.finalUrl ?? `${BASE}${path}`;
    const url = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(target)}&strategy=mobile&category=performance&key=${encodeURIComponent(key)}`;
    const r = await jsonRequest(url, { timeout: 90000 });
    if (r.status !== 200 || !r.json?.lighthouseResult) { results.push({ path, status: r.status, error: redact(r.json?.error?.message ?? r.error ?? "no result") }); continue; }
    const lh = r.json.lighthouseResult;
    const score = lh.categories?.performance?.score ?? null;
    const audit = (k) => lh.audits?.[k]?.numericValue ?? null;
    results.push({ path, status: 200, score, lcp_ms: audit("largest-contentful-paint"), cls: audit("cumulative-layout-shift"), tbt_ms: audit("total-blocking-time") });
    if (score !== null && score < 0.8) add({ id: `psi:${path}:mobile`, category: "performance", severity: score < 0.5 ? "high" : "medium", title: `PageSpeed mobile score ${Math.round(score * 100)} on ${path}`, ...FIX.weight });
  }
  weightReport.psi = { status: results.some((r) => r.status === 200) ? "ok" : "error", results };
  if (weightReport.psi.status === "error") add({ id: "psi:unavailable", category: "tooling", severity: "info", title: "PageSpeed Insights API returned no results", detail: results.map((r) => `${r.path}: ${r.status} ${r.error ?? ""}`).join("; "), fix: "Enable the PageSpeed Insights API on the key's Google Cloud project.", files: [] });
}

// ---------------------------------------------------------------- 6. backend
const ZERO_UUID = "00000000-0000-4000-8000-000000000000";
const API_CHECKS = [
  { path: "/health", expect: [200], severity: "critical" },
  { path: "/project-showcase", expect: [200], severity: "medium" },
  { path: "/api/analytics/canonical", expect: [200], severity: "low" },
  { path: "/api/ai-facts.json", expect: [200], severity: "medium" },
  { path: "/api/conv-analytics/health", expect: [200], severity: "medium" },
  // Quota-gated: anonymous callers get 401 "Sign-in required after free quota" once the free quota is spent.
  { path: "/api/conv-analytics/skills", expect: [200, 401], severity: "low" },
  { path: "/api/dash/catalog", expect: [200], severity: "medium" },
  { path: "/api/dash/showcase", expect: [200], severity: "medium" },
  { path: "/api/headshot-studio/prompts", expect: [200], severity: "low" },
  { path: `/api/fortune/${ZERO_UUID}`, expect: [404], severity: "medium", label: "/api/fortune/{id} (store reachable)" },
  { path: `/api/dash/${ZERO_UUID}/spec`, expect: [404], severity: "medium", label: "/api/dash/{id}/spec (store reachable)" },
];
const CORS_CHECKS = ["/api/fortune/create", "/api/dash/create", "/api/intake/message", "/api/booking/free", "/api/conv-analytics/stream"];
const apiReport = { endpoints: [], cors: [] };
async function checkApi() {
  const results = await pool(API_CHECKS, 4, async (c) => ({ c, r: await rawRequest(`${API}${c.path}`, { headers: { accept: "application/json" } }) }));
  for (const { c, r } of results) {
    const label = c.label ?? c.path;
    const ok = c.expect.includes(r.status);
    let detail = null;
    if (c.path === "/health") { try { detail = JSON.parse(r.body.toString("utf8")); } catch { detail = r.body.toString("utf8").slice(0, 80); } }
    apiReport.endpoints.push({ path: label, status: r.status, ok, ms: r.ms, health: detail ?? undefined });
    if (!ok) add({ id: `api:${label}:status`, category: "backend", severity: c.severity, title: `Backend ${label} returns ${r.status || "error"} (expected ${c.expect.join("/")})`, detail: r.error, ...FIX.api });
    else if (c.path === "/health" && r.ms > 3000) add({ id: "api:/health:slow", category: "backend", severity: "low", title: `Backend /health took ${r.ms} ms`, ...FIX.api });
  }
  const cors = await pool(CORS_CHECKS, 3, async (path) => {
    const r = await rawRequest(`${API}${path}`, { method: "OPTIONS", headers: { origin: BASE, "access-control-request-method": "POST", "access-control-request-headers": "content-type" } });
    return { path, status: r.status, allow_origin: r.headers["access-control-allow-origin"] ?? null };
  });
  for (const c of cors) {
    const ok = c.status >= 200 && c.status < 300 && (c.allow_origin === BASE || c.allow_origin === "*");
    apiReport.cors.push({ ...c, ok });
    if (!ok) add({ id: `api:cors:${c.path}`, category: "backend", severity: "high", title: `CORS preflight for ${c.path} fails from ${BASE} (${c.status}, ACAO ${c.allow_origin ?? "none"})`, ...FIX.api });
  }
}

// ---------------------------------------------------------------- 7. model drift
const MODEL_RE = /["'`]((?:claude-(?:opus|sonnet|haiku|instant|\d)[a-z0-9.-]*\d[a-z0-9.-]*)|(?:gemini-(?:\d|embedding|exp)[a-z0-9.-]*)|(?:text-embedding-[a-z0-9-]+)|(?:gpt-\d[a-z0-9.-]*)|(?:gpt-4o[a-z0-9.-]*)|(?:o\d(?:-mini|-pro)?(?:-\d{4}-\d{2}-\d{2})?)|(?:imagen-[a-z0-9.-]+)|(?:chatgpt-4o-latest))["'`]/g;
function providerOf(id) {
  if (id.startsWith("claude-")) return "anthropic";
  if (id.startsWith("gemini-") || id.startsWith("imagen-")) return "google";
  return "openai";
}
function walkFiles(dir, out = []) {
  let entries = [];
  try { entries = readdirSync(dir); } catch { return out; }
  for (const name of entries) {
    if (["node_modules", "__pycache__", ".venv", "venv", "tests", "test", ".pytest_cache", "certs"].includes(name) || name.startsWith(".")) continue;
    const p = join(dir, name);
    let st; try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) walkFiles(p, out);
    else if (/\.(py|ts|tsx|js|mjs|json|ya?ml|toml|sh)$/.test(name) && st.size < 2_000_000) out.push(p);
  }
  return out;
}
function extractModels() {
  const uses = new Map(); // id -> [{file, line}]
  const roots = ["backend", "scripts"].map((r) => join(REPO, r));
  for (const root of roots) {
    for (const file of walkFiles(root)) {
      if (file.endsWith("site-watch.mjs")) continue;
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, i) => {
        for (const m of line.matchAll(MODEL_RE)) {
          const id = m[1];
          if (!uses.has(id)) uses.set(id, []);
          uses.get(id).push({ file: relative(REPO, file), line: i + 1 });
        }
      });
    }
  }
  // Model overrides in the production env file (values are model names, never secrets).
  for (const [k, v] of Object.entries(providerEnv)) {
    if (/MODEL/.test(k) && !/KEY|TOKEN|SECRET/.test(k) && /^[a-z0-9][a-z0-9.\-]+$/i.test(v) && /^(claude|gemini|gpt|o\d|text-embedding|imagen)/.test(v)) {
      if (!uses.has(v)) uses.set(v, []);
      uses.get(v).push({ file: `${relative(REPO, ENV_FILE)} (${k})`, line: null });
    }
  }
  return uses;
}
function familyOf(id) {
  const base = id.replace(/-\d{8}$/, "").replace(/-\d{4}-\d{2}-\d{2}$/, "");
  const nums = [];
  // Claude uses dash-separated versions (claude-haiku-4-5), others dotted (gemini-3.5-flash-lite).
  const family = base.replace(/(?<=-)(\d+(?:[.-]\d+)*)(?=-|$)/g, (m) => { nums.push(...m.split(/[.-]/).map(Number)); return "#"; });
  return { family, version: nums };
}
function cmpVersion(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d) return d;
  }
  return 0;
}
async function listProviderModels(provider) {
  if (provider === "anthropic") {
    const key = providerEnv.CLAUDE_API_KEY || providerEnv.ANTHROPIC_API_KEY;
    if (!key) return { status: "no-key", models: [] };
    const models = [];
    let after = null;
    for (let i = 0; i < 10; i++) {
      const r = await jsonRequest(`https://api.anthropic.com/v1/models?limit=1000${after ? `&after_id=${after}` : ""}`, { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } });
      if (r.status !== 200) return { status: `http-${r.status}`, error: redact(r.json?.error?.message ?? r.error), models };
      models.push(...(r.json.data ?? []).map((m) => m.id));
      if (!r.json.has_more) break;
      after = r.json.last_id;
    }
    return { status: "ok", models };
  }
  if (provider === "openai") {
    const key = providerEnv.OPENAI_API_KEY;
    if (!key) return { status: "no-key", models: [] };
    const r = await jsonRequest("https://api.openai.com/v1/models", { headers: { authorization: `Bearer ${key}` } });
    if (r.status !== 200) return { status: `http-${r.status}`, error: redact(r.json?.error?.message ?? r.error), models: [] };
    return { status: "ok", models: (r.json.data ?? []).map((m) => m.id) };
  }
  const key = providerEnv.GEMINI_API_KEY || providerEnv.GOOGLE_API_KEY;
  if (!key) return { status: "no-key", models: [] };
  const models = [];
  let token = null;
  for (let i = 0; i < 10; i++) {
    const r = await jsonRequest(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`, { headers: { "x-goog-api-key": key } });
    if (r.status !== 200) return { status: `http-${r.status}`, error: redact(r.json?.error?.message ?? r.error), models };
    models.push(...(r.json.models ?? []).map((m) => m.name.replace(/^models\//, "")));
    token = r.json.nextPageToken;
    if (!token) break;
  }
  return { status: "ok", models };
}
async function getModel(provider, id) {
  if (provider === "anthropic") {
    const key = providerEnv.CLAUDE_API_KEY || providerEnv.ANTHROPIC_API_KEY;
    return (await jsonRequest(`https://api.anthropic.com/v1/models/${encodeURIComponent(id)}`, { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } })).status;
  }
  if (provider === "openai") {
    return (await jsonRequest(`https://api.openai.com/v1/models/${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${providerEnv.OPENAI_API_KEY}` } })).status;
  }
  return (await jsonRequest(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(id)}`, { headers: { "x-goog-api-key": providerEnv.GEMINI_API_KEY || providerEnv.GOOGLE_API_KEY } })).status;
}
/** Preview Gemini IDs can be listed yet 404 (or be silently re-routed) on generate; a 1-token probe tells. */
async function probeGeminiGenerate(id) {
  const key = providerEnv.GEMINI_API_KEY || providerEnv.GOOGLE_API_KEY;
  if (/embedding|image|imagen|tts|live|audio/.test(id)) return null; // non-text or billable-per-image; skip
  const r = await jsonRequest(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(id)}:generateContent`, {
    method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "ok" }] }], generationConfig: { maxOutputTokens: 1 } }), timeout: 30000,
  });
  return { status: r.status, served_as: r.json?.modelVersion ?? null };
}
const DEPRECATION_PAGES = {
  google: ["https://ai.google.dev/gemini-api/docs/deprecations"],
  anthropic: ["https://platform.claude.com/docs/en/about-claude/model-deprecations", "https://docs.anthropic.com/en/docs/about-claude/model-deprecations"],
  openai: ["https://developers.openai.com/api/docs/deprecations", "https://platform.openai.com/docs/deprecations"],
};
async function deprecationRows(provider) {
  for (const url of DEPRECATION_PAGES[provider]) {
    const r = await follow(url, { headers: { accept: "text/html", "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36" } });
    if (r.status !== 200) continue;
    const html = r.body.toString("utf8");
    const rows = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => [...m[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => textOf(c[1])));
    return { status: "ok", source: url, rows: rows.filter((r) => r.length >= 2) };
  }
  return { status: "unavailable", rows: [] };
}
const modelReport = { providers: {}, deprecation_sources: {}, models: [] };
async function checkModels() {
  const uses = extractModels();
  const byProvider = { anthropic: [], openai: [], google: [] };
  for (const id of uses.keys()) byProvider[providerOf(id)].push(id);
  for (const provider of Object.keys(byProvider)) {
    if (!byProvider[provider].length) continue;
    const listed = await listProviderModels(provider);
    modelReport.providers[provider] = { status: listed.status, count: listed.models.length, error: listed.error };
    if (listed.status !== "ok") add({ id: `model-provider:${provider}:unavailable`, category: "models", severity: "medium", title: `Could not list ${provider} models (${listed.status})`, detail: listed.error, fix: "Check the provider key in backend/.env.production.", files: ["backend/.env.production"] });
    const dep = await deprecationRows(provider);
    modelReport.deprecation_sources[provider] = { status: dep.status, source: dep.source ?? null };
    const listedSet = new Set(listed.models);
    for (const id of byProvider[provider].sort()) {
      const locations = uses.get(id);
      const files = [...new Set(locations.map((l) => (l.line ? `${l.file}:${l.line}` : l.file)))];
      const entry = { id, provider, locations: files.slice(0, 8), listed: listedSet.has(id), get_status: null, preview: /preview|-exp\b|experimental/.test(id), deprecation: null, generate_probe: null, newer_in_family: [] };
      if (listed.status === "ok" && !entry.listed) entry.get_status = await getModel(provider, id);
      if (provider === "google" && entry.preview && listed.status === "ok") entry.generate_probe = await probeGeminiGenerate(id);
      // Only the first column names the deprecated model (later columns hold replacements); skip rows marked Active.
      const depRow = dep.rows.find((cells) => (cells[0].split(/[\s,/]+/).includes(id) || cells[0] === id) && !cells.slice(1).some((c) => /^active$/i.test(c.trim())));
      if (depRow) entry.deprecation = depRow.slice(0, 4).join(" | ").slice(0, 240);
      const fam = familyOf(id);
      if (fam.version.length) {
        entry.newer_in_family = listed.models.filter((m) => {
          if (/preview|-exp\b|experimental/.test(m)) return false;
          const f = familyOf(m);
          return f.family === fam.family && f.version.length && cmpVersion(f.version, fam.version) > 0;
        }).sort((a, b) => cmpVersion(familyOf(b).version, familyOf(a).version)).slice(0, 3);
      }
      modelReport.models.push(entry);
      const fileList = files.slice(0, 4).map((f) => f.replace(/:\d+$/, "")).filter((f) => !f.includes("(")).filter((v, i, a) => a.indexOf(v) === i);
      const notFound = (listed.status === "ok" && !entry.listed && entry.get_status === 404) || entry.generate_probe?.status === 404;
      if (notFound) {
        add({ id: `model:${id}:not-found`, category: "models", severity: "high", title: `Model ${id} returns 404 at ${provider}`, detail: `used at ${files.slice(0, 3).join(", ")}`, fix: entry.newer_in_family.length ? `Move to ${entry.newer_in_family[0]} (newest listed in family).` : "Move to a live model from the provider list.", files: fileList });
      } else if (listed.status === "ok" && !entry.listed && entry.get_status !== 200) {
        add({ id: `model:${id}:unlisted`, category: "models", severity: "medium", title: `Model ${id} is not in the ${provider} model list (get ${entry.get_status})`, detail: `used at ${files.slice(0, 3).join(", ")}`, fix: "Verify the ID; switch to a listed model.", files: fileList });
      }
      if (entry.deprecation) add({ id: `model:${id}:deprecated`, category: "models", severity: "medium", title: `Model ${id} appears on the ${provider} deprecation page`, detail: entry.deprecation, fix: entry.newer_in_family.length ? `Plan a move to ${entry.newer_in_family[0]}.` : "Plan a move to the provider's recommended replacement.", files: fileList });
      if (entry.preview) add({ id: `model:${id}:preview`, category: "models", severity: "medium", title: `Preview model ${id} in use${entry.generate_probe?.served_as && entry.generate_probe.served_as !== id ? ` (served as ${entry.generate_probe.served_as})` : ""}`, detail: `used at ${files.slice(0, 3).join(", ")}`, fix: "Pin the GA model ID; preview IDs can be shut down without notice.", files: fileList });
      if (entry.newer_in_family.length && !notFound) add({ id: `model:${id}:newer-available`, category: "models", severity: "info", title: `${id} has newer family members: ${entry.newer_in_family.join(", ")}`, detail: `used at ${files.slice(0, 3).join(", ")}; check price/quality before swapping`, fix: `Evaluate ${entry.newer_in_family[0]} as a like-for-like successor.`, files: fileList });
    }
  }
}

// ---------------------------------------------------------------- 8. production logs (collected by the job wrapper)
let prodReport = null;
function ingestProdLogs() {
  if (!args.prodLogs) return;
  try {
    prodReport = JSON.parse(readFileSync(args.prodLogs, "utf8"));
  } catch (e) {
    fail("prod-logs", e);
    return;
  }
  const c = prodReport.counts ?? {};
  if (prodReport.logs_status !== "ok") add({ id: "prod:logs-unavailable", category: "production", severity: "low", title: `Omarchy backend logs not collected (${prodReport.logs_status})`, fix: "Check SSH to Omarchy and the portfolio-backend container.", files: [] });
  if (prodReport.db_status && prodReport.db_status !== "ok") add({ id: "prod:db-unavailable", category: "production", severity: "low", title: `Booking/intake counts unavailable (${prodReport.db_status})`, fix: "Check SUPABASE_DB_URL in the backend container (password rotation).", files: ["backend/.env.production"] });
  const sig = (k) => (prodReport.signatures?.[k] ?? []).slice(0, 4).join("; ");
  if (c.webhook_errors > 0) add({ id: "prod:webhook-errors", category: "production", severity: "high", title: `${c.webhook_errors} webhook error line(s) since last run`, detail: sig("webhook"), fix: "Inspect Stripe/PayPal webhook handlers; replay failed events from the Stripe dashboard if bookings were affected.", files: ["backend/main.py"] });
  if (c.booking_errors > 0) add({ id: "prod:booking-errors", category: "production", severity: "high", title: `${c.booking_errors} booking error line(s) since last run`, detail: sig("booking"), fix: "Check the booking DB pool, calendar and email integrations.", files: ["backend/main.py", "backend/calendar_service.py"] });
  if (c.intake_errors > 0) add({ id: "prod:intake-errors", category: "production", severity: "medium", title: `${c.intake_errors} intake error/warning line(s) since last run`, detail: sig("intake"), fix: "Check the intake agent model and tool schema.", files: ["backend/intake_agent.py"] });
  if (c.stuck_runs > 0 || (prodReport.db?.stuck_fortune_runs ?? 0) > 0) add({ id: "prod:stuck-runs", category: "production", severity: "medium", title: `Fortune stuck-run sweep: ${c.stuck_runs ?? 0} log line(s) (swept rows or sweep failures), ${prodReport.db?.stuck_fortune_runs ?? 0} run(s) still queued/streaming >20 min`, detail: sig("stuck"), fix: "Check the Fortune runner and its model provider.", files: ["backend/fortune/store.py", "backend/main.py"] });
  if (c.tracebacks > 0) add({ id: "prod:tracebacks", category: "production", severity: "medium", title: `${c.tracebacks} Python traceback(s) in backend logs since last run`, detail: sig("other"), fix: "Read the tracebacks (docker logs) and fix the failing route.", files: ["backend/main.py"] });
}

// ---------------------------------------------------------------- diff
function diffAgainst(previousPath) {
  if (!previousPath || !existsSync(previousPath)) return { baseline: true, previous: null, new: [], regressions: [], resolved: [], unchanged: findings.length };
  let prev;
  try { prev = JSON.parse(readFileSync(previousPath, "utf8")); } catch (e) { fail("previous", e); return { baseline: true, previous: null, new: [], regressions: [], resolved: [], unchanged: findings.length }; }
  const prevMap = new Map((prev.findings ?? []).map((f) => [f.id, f]));
  const curMap = new Map(findings.map((f) => [f.id, f]));
  const brief = (f, kind) => ({ id: f.id, title: f.title, severity: f.severity, category: f.category, fix: f.fix, files: f.files, kind });
  const neu = [];
  const regressions = [];
  for (const f of findings) {
    const p = prevMap.get(f.id);
    if (!p) {
      neu.push(brief(f, "new"));
      if (SEVERITY_RANK[f.severity] >= SEVERITY_RANK.medium) regressions.push(brief(f, "new"));
    } else if (SEVERITY_RANK[f.severity] > SEVERITY_RANK[p.severity]) {
      regressions.push({ ...brief(f, "worsened"), previous_severity: p.severity });
    }
  }
  const resolved = (prev.findings ?? []).filter((f) => !curMap.has(f.id)).map((f) => brief(f, "resolved"));
  return { baseline: false, previous: { path: previousPath, generated_at: prev.generated_at ?? null }, new: neu, regressions, resolved, unchanged: findings.length - neu.length };
}

// ---------------------------------------------------------------- main
const STAGES = [
  ["pages", checkPages], ["links", checkLinks], ["robots", checkRobots], ["soft404", checkSoft404],
  ["weight", checkWeight], ["psi", checkPsi], ["api", checkApi], ["models", checkModels],
];
const startedAt = new Date();
const stageMs = {};
for (const [name, fn] of STAGES) {
  if (args.skip.has(name)) { stageMs[name] = "skipped"; continue; }
  const t = Date.now();
  try { await fn(); } catch (e) { fail(name, e); }
  stageMs[name] = Date.now() - t;
}
ingestProdLogs();

findings.sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || a.id.localeCompare(b.id));
const diff = diffAgainst(args.previous);
const bySeverity = Object.fromEntries(Object.keys(SEVERITY_RANK).map((s) => [s, findings.filter((f) => f.severity === s).length]));
const home = weightReport.pages.find((p) => p.path === "/");
const kpis = {
  sitemap_urls: sitemapUrls.length,
  pages_direct_200: pages.filter((p) => p.row.status === 200 && p.row.hops.length === 0).length,
  pages_redirecting: pages.filter((p) => p.row.hops.length > 0).length,
  pages_not_200: pages.filter((p) => p.row.status !== 200).length,
  broken_internal_links: linkReport.broken.length,
  broken_llms_links: linkReport.llms.broken.length,
  soft_404s: soft404Report.filter((s) => s.soft_404).length,
  ai_agents_disallowed: robotsReport.agents.filter((a) => !a.robots_allows_root).map((a) => a.token),
  home_transfer_kb: home?.total_kb ?? null,
  home_js_kb: home?.by_kind_kb?.js ?? null,
  api_ok: `${apiReport.endpoints.filter((e) => e.ok).length}/${apiReport.endpoints.length}`,
  models_flagged: new Set(findings.filter((f) => f.category === "models" && f.severity !== "info").map((f) => f.id.split(":")[1])).size,
  median_words: (() => { const w = pages.map((p) => p.row.words).sort((a, b) => a - b); return w.length ? w[Math.floor(w.length / 2)] : null; })(),
  prod_error_lines: prodReport?.counts?.error_lines ?? null,
  bookings_since_last_run: prodReport?.db?.bookings_since ?? null,
  intake_briefs_since_last_run: prodReport?.db?.intake_since ?? null,
  findings_total: findings.length,
  findings_by_severity: bySeverity,
};
const output = {
  schema_version: 1,
  script_version: SCRIPT_VERSION,
  generated_at: new Date().toISOString(),
  started_at: startedAt.toISOString(),
  base: BASE,
  api: API,
  repo_commit: (() => { try { return execFileSync("git", ["-C", REPO, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim(); } catch { return null; } })(),
  stage_ms: stageMs,
  errors,
  kpis,
  diff_summary: diff.baseline ? "baseline (no previous findings.json)" : (diff.new.length || diff.resolved.length || diff.regressions.length) ? `${diff.new.length} new, ${diff.regressions.length} regressions, ${diff.resolved.length} resolved` : "no change",
  previous: diff.previous,
  regressions: diff.regressions,
  new: diff.new,
  resolved: diff.resolved,
  findings,
  checks: { pages: pages.map((p) => p.row), links: linkReport, robots: robotsReport, soft404: soft404Report, weight: weightReport, api: apiReport, models: modelReport, production: prodReport },
};
mkdirSync(args.out, { recursive: true });
const outPath = join(args.out, "findings.json");
writeFileSync(outPath, JSON.stringify(output, null, 2) + "\n");
console.log(JSON.stringify({ status: errors.length ? "partial" : "ok", findings: findings.length, by_severity: bySeverity, diff: output.diff_summary, regressions: diff.regressions.length, errors: errors.map((e) => e.stage), out: outPath }));
