#!/usr/bin/env node
/**
 * site-watch.mjs — deterministic yanqing.app health sweep (no LLM, no npm dependencies).
 *
 * Stage order (model freshness first, then per-project & live-demo health, then SEO/perf/API):
 *   1. models   — runtime model IDs (backend/, scripts/, functions/, frontend, live container env)
 *                 vs Anthropic, OpenAI, Google, ElevenLabs lists, deprecation docs (with row_count
 *                 & shutdown-date severity escalation), GA+preview Gemini generate probes,
 *                 model-policy.json intentional pins/watchlists, provider_health.json ingestion,
 *                 and user-facing copy-drift checks (constants.ts, components/)
 *   2. projects — public page health for every project slug derived dynamically from constants.ts
 *                 plus /consult (direct 200, H1 contract, canonical, prerendered body, cover media,
 *                 extra subroutes/embeds, and 301 legacy redirects)
 *   3. demos    — live end-to-end functional checks (SSE/POST/multipart/bridge/booking/intake) over
 *                 --demo-api (default http://127.0.0.1:18100), guarded by single-flight lock,
 *                 no retries on metered calls, $0.05 spend cap ($0.25 with --include-expensive),
 *                 quota pre-checks (skipped_quota), --no-billable dry-run, and --include-expensive
 *   4. pages    — every sitemap URL (status, hops, canonical, meta lengths, H1, words, JSON-LD)
 *   5. links    — internal links + /llms.txt + /llms-full.txt
 *   6. robots   — robots.txt policy and HTTP status per AI crawler UA
 *   7. soft404  — soft-404 / 301 / 410 probes
 *   8. weight   — page transfer & asset caching checks
 *   9. psi      — PageSpeed Insights (when PSI_API_KEY is set)
 *  10. api      — public portfolio-api.yanqing.app read-only GETs + CORS preflights
 *
 * Usage:
 *   node scripts/site-watch.mjs --out DIR [--previous FILE] [--prod-logs FILE]
 *        [--runtime-models FILE] [--provider-health FILE] [--policy FILE]
 *        [--base https://yanqing.app] [--api https://portfolio-api.yanqing.app]
 *        [--demo-api http://127.0.0.1:18100] [--repo PATH] [--env-file PATH]
 *        [--only models,projects,demos] [--skip psi,...]
 *        [--no-billable] [--include-expensive] [--spend-cap 0.05]
 *
 * Secrets: provider keys are read from --env-file (default <repo>/backend/.env.production)
 * and PSI_API_KEY / HEADSHOT_TEST_JWT from the environment. They are sent only in request
 * headers (or PSI query string) and redacted from every string written to findings.json.
 */
import { request as httpsRequest } from "node:https";
import { request as httpRequest } from "node:http";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  readdirSync,
  statSync,
  rmSync,
} from "node:fs";
import { join, resolve, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import { randomBytes } from "node:crypto";

export const SCRIPT_VERSION = 2;
export const UA = "yanqing-app-site-watch/1.0 (+https://yanqing.app)";
export const SEVERITY_RANK = { info: 0, low: 1, medium: 2, high: 3, critical: 4 };
export const STAGE_NAMES = [
  "models",
  "projects",
  "demos",
  "pages",
  "links",
  "robots",
  "soft404",
  "weight",
  "psi",
  "api",
];
const STAGE_CATEGORIES = {
  models: ["models"],
  projects: ["projects"],
  demos: ["demos"],
  pages: ["seo", "content"],
  links: ["seo", "geo"],
  robots: ["geo", "seo"],
  soft404: ["seo"],
  weight: ["performance"],
  psi: ["performance", "tooling"],
  api: ["backend"],
};
const CATEGORY_PRIORITY = {
  models: 0,
  demos: 1,
  projects: 2,
  production: 3,
  backend: 4,
  seo: 5,
  geo: 6,
  content: 7,
  performance: 8,
  tooling: 9,
};

// ---------------------------------------------------------------- args
export function parseArgs(argv) {
  const out = { skip: new Set(), only: null, noBillable: false, includeExpensive: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Missing value for ${a}`);
      return argv[++i];
    };
    if (a === "--out") out.out = next();
    else if (a === "--previous") out.previous = next();
    else if (a === "--prod-logs") out.prodLogs = next();
    else if (a === "--runtime-models") out.runtimeModels = next();
    else if (a === "--provider-health") out.providerHealth = next();
    else if (a === "--policy") out.policy = next();
    else if (a === "--base") out.base = next();
    else if (a === "--api") out.api = next();
    else if (a === "--demo-api") out.demoApi = next();
    else if (a === "--repo") out.repo = next();
    else if (a === "--env-file") out.envFile = next();
    else if (a === "--lock-dir") out.lockDir = next();
    else if (a === "--spend-cap") out.spendCap = Number(next());
    else if (a === "--only") {
      if (!out.only) out.only = new Set();
      next().split(",").filter(Boolean).forEach((s) => out.only.add(s.trim()));
    } else if (a === "--skip") {
      next().split(",").filter(Boolean).forEach((s) => out.skip.add(s.trim()));
    } else if (a === "--no-billable") out.noBillable = true;
    else if (a === "--include-expensive") out.includeExpensive = true;
    else if (a === "--help" || a === "-h") out.help = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (out.only) {
    for (const stage of out.only) {
      if (!STAGE_NAMES.includes(stage)) {
        throw new Error(`Unknown stage in --only: ${stage} (valid: ${STAGE_NAMES.join(",")})`);
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- pure model helpers
export const MODEL_RE = /["'`]((?:claude-(?:opus|sonnet|haiku|instant|\d)[a-z0-9.-]*\d[a-z0-9.-]*)|(?:gemini-(?:\d|embedding|exp|nano-banana)[a-z0-9.-]*)|(?:text-embedding-[a-z0-9-]+)|(?:gpt-\d[a-z0-9.-]*)|(?:gpt-4o[a-z0-9.-]*)|(?:o\d(?:-mini|-pro)?(?:-\d{4}-\d{2}-\d{2})?)|(?:imagen-[a-z0-9.-]+)|(?:chatgpt-4o-latest)|(?:eleven_[a-z0-9_]+))["'`]/g;

const SAFE_MODEL_VALUE_RE = /^(?:claude-|gemini-|gpt-|o\d|text-embedding-|imagen-|chatgpt-|eleven_)[a-z0-9._-]+$/i;
const SENSITIVE_KEY_RE = /(?:KEY|TOKEN|SECRET|PASS|PWD|URL|DSN|AUTH|CRED|COOKIE|PRIVATE|SIG)/i;

export function providerOf(id) {
  if (id.startsWith("claude-")) return "anthropic";
  if (id.startsWith("gemini-") || id.startsWith("imagen-")) return "google";
  if (id.startsWith("eleven_")) return "elevenlabs";
  return "openai";
}

export function isPreviewModel(id) {
  return /(?:^|[-_])(?:preview|exp|experimental)(?:$|[-_0-9])/i.test(id);
}

/**
 * Normalize a model ID into { family, version[] } so preview/experimental/dated IDs
 * share the exact same family template as their GA counterparts.
 */
export function familyOf(id) {
  let base = String(id ?? "").trim();
  // Iteratively strip trailing date tags and preview/exp/experimental suffixes in either order.
  for (let i = 0; i < 4; i++) {
    const prev = base;
    base = base
      .replace(/-\d{8}$/, "")
      .replace(/-\d{4}-\d{2}-\d{2}$/, "")
      .replace(/-(?:preview|exp|experimental)(?:-(?:\d{2}-\d{2}|\d{2}-\d{4}|\d{4}-\d{2}-\d{2}|\d{4}|\d{8}|[a-z0-9.]+))?$/i, "");
    if (base === prev) break;
  }
  const nums = [];
  let family;
  if (base.startsWith("eleven_")) {
    // ElevenLabs models use underscore_vN notation (e.g., eleven_multilingual_v2 -> eleven_multilingual_v#).
    family = base.replace(/(?<=_v)(\d+(?:[._]\d+)*)(?=_|$)/g, (m) => {
      nums.push(...m.split(/[._]/).map(Number));
      return "#";
    });
  } else {
    // Claude uses dash-separated versions (claude-haiku-4-5), others dotted (gemini-3.5-flash-lite).
    family = base.replace(/(?<=-)(\d+(?:[.-]\d+)*)(?=-|$)/g, (m) => {
      nums.push(...m.split(/[.-]/).map(Number));
      return "#";
    });
  }
  return { family, version: nums };
}

export function cmpVersion(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/**
 * Find GA successor models in the same family.
 * Preview models match their own GA release (cmp >= 0); GA models match strictly higher versions (cmp > 0).
 */
export function findNewerInFamily(id, listedModels) {
  const fam = familyOf(id);
  if (!fam.version.length) return [];
  const preview = isPreviewModel(id);
  const candidates = (listedModels ?? []).filter((m) => {
    if (m === id || isPreviewModel(m)) return false;
    const f = familyOf(m);
    if (f.family !== fam.family || !f.version.length) return false;
    const cmp = cmpVersion(f.version, fam.version);
    return preview ? cmp >= 0 : cmp > 0;
  });
  // Sort newest version first; prefer shorter alias over dated snapshot when versions tie.
  candidates.sort((a, b) => {
    const vc = cmpVersion(familyOf(b).version, familyOf(a).version);
    if (vc !== 0) return vc;
    const aDated = /-\d{8}$|-\d{4}-\d{2}-\d{2}$/.test(a) ? 1 : 0;
    const bDated = /-\d{8}$|-\d{4}-\d{2}-\d{2}$/.test(b) ? 1 : 0;
    if (aDated !== bDated) return aDated - bDated;
    return a.length - b.length || a.localeCompare(b);
  });
  return [...new Set(candidates)].slice(0, 3);
}

/** Strictly filter env key/value map to non-secret model overrides only. */
export function filterRuntimeModelEnv(envMap) {
  const safe = {};
  if (!envMap || typeof envMap !== "object") return safe;
  for (const [k, v] of Object.entries(envMap)) {
    if (typeof k !== "string" || typeof v !== "string") continue;
    const val = v.trim();
    if (!/MODEL/i.test(k) || SENSITIVE_KEY_RE.test(k)) continue;
    if (!SAFE_MODEL_VALUE_RE.test(val)) continue;
    safe[k] = val;
  }
  return safe;
}

const MONTHS = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

/**
 * Parse shutdown date from deprecation table cells (after column 0).
 * Supports ISO (2026-06-25) and English dates (June 25, 2026 / 25 June 2026).
 * When multiple dates appear (e.g. Deprecated + Shutdown columns), selects the latest date.
 */
export function parseShutdownDays(cells, nowMs = Date.now()) {
  const text = (cells ?? []).slice(1).join(" ");
  const found = [];

  for (const m of text.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g)) {
    const ts = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (Number.isFinite(ts)) found.push({ iso: `${m[1]}-${m[2]}-${m[3]}`, ts });
  }
  for (const m of text.matchAll(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/gi)) {
    const mon = MONTHS[m[1].toLowerCase()];
    const day = Number(m[2]);
    const year = Number(m[3]);
    if (mon !== undefined && day >= 1 && day <= 31) {
      const ts = Date.UTC(year, mon, day);
      const iso = `${year}-${String(mon + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      found.push({ iso, ts });
    }
  }
  for (const m of text.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?,?\s+(20\d{2})\b/gi)) {
    const day = Number(m[1]);
    const mon = MONTHS[m[2].toLowerCase()];
    const year = Number(m[3]);
    if (mon !== undefined && day >= 1 && day <= 31) {
      const ts = Date.UTC(year, mon, day);
      const iso = `${year}-${String(mon + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      found.push({ iso, ts });
    }
  }
  if (!found.length) return { date: null, days: null };
  found.sort((a, b) => b.ts - a.ts);
  const latest = found[0];
  const days = Math.round((latest.ts - nowMs) / 864e5);
  return { date: latest.iso, days };
}

/** Map days until shutdown to finding severity (<=30d high, <=90d medium, >90d low, unknown medium). */
export function deprecationSeverity(days) {
  if (days === null || days === undefined || !Number.isFinite(days)) return "medium";
  if (days <= 30) return "high";
  if (days <= 90) return "medium";
  return "low";
}

/**
 * Parse deprecation tables from HTML (<tr>/<td>), Markdoc ({% table %} blocks), or Markdown (| a | b |).
 * Returns array of rows (each row is string[] with >= 2 cells).
 */
export function parseDeprecationTables(bodyText) {
  const text = String(bodyText ?? "");
  // 1. HTML tables
  const htmlRows = [...text.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
    .map((m) => [...m[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => textOf(c[1])))
    .filter((row) => row.length >= 2);
  if (htmlRows.length > 0) return htmlRows;

  // 2. Markdoc {% table %} ... {% /table %} blocks (e.g. aistudio.google.com/docs/deprecations.md.txt)
  const markdocRows = [];
  for (const tbl of text.matchAll(/\{%\s*table\s*%\}([\s\S]*?)\{%\s*\/table\s*%\}/gi)) {
    const sections = tbl[1].split(/^\s*---\s*$/m);
    for (const sec of sections) {
      const cells = [];
      for (const line of sec.split(/\r?\n/)) {
        const m = line.match(/^\s*\*\s+(.*)$/);
        if (m) cells.push(m[1].replace(/`/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim());
        else if (cells.length && line.trim()) cells[cells.length - 1] += " " + line.trim().replace(/`/g, "");
      }
      if (cells.length >= 2) markdocRows.push(cells);
    }
  }
  if (markdocRows.length > 0) return markdocRows;

  // 3. GFM Markdown pipe tables
  const mdRows = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) continue;
    if (/^\|[\s:|-]+\|$/.test(trimmed)) continue; // separator row
    const cells = trimmed.slice(1, -1).split("|").map((c) => c.replace(/`/g, "").trim());
    if (cells.length >= 2) mdRows.push(cells);
  }
  return mdRows;
}

/** Find a deprecation row for `id`, ignoring Active / "No shutdown date announced" rows. */
export function matchDeprecationRow(rows, id) {
  const needle = String(id ?? "").toLowerCase();
  return (rows ?? []).find((cells) => {
    if (!cells?.length) return false;
    const tokens = cells[0].toLowerCase().split(/[^a-z0-9._-]+/).filter(Boolean);
    if (!tokens.includes(needle)) return false;
    const rest = cells.slice(1);
    if (rest.some((c) => /^(?:active|no shutdown date announced|none|n\/a)$/i.test(c.trim()))) return false;
    return true;
  }) ?? null;
}

/** Evaluate whether a model ID has an active or expired intentional pin in model-policy.json. */
export function evaluateModelPolicy(id, policy, nowMs = Date.now()) {
  const pin = policy?.pins?.[id];
  if (!pin) return { pinned: false, pin_expired: false, reason: null, review_after: null };
  const reviewAfter = pin.review_after ?? null;
  const reviewMs = reviewAfter ? Date.parse(`${reviewAfter}T00:00:00Z`) : NaN;
  const expired = Boolean(reviewAfter && Number.isFinite(reviewMs) && reviewMs <= nowMs);
  return {
    pinned: !expired,
    pin_expired: expired,
    reason: pin.reason ?? null,
    review_after: reviewAfter,
  };
}

/** Find cross-family watch candidates defined in model-policy.json watch_families. */
export function findWatchCandidates(id, provider, listedModels, policy, excludeIds = []) {
  const spec = policy?.watch_families?.[id];
  if (!spec || !spec.pattern) return [];
  if (spec.provider && spec.provider !== provider) return [];
  let re;
  try { re = new RegExp(spec.pattern, "i"); } catch { return []; }
  const exclude = new Set([id, ...excludeIds]);
  return (listedModels ?? [])
    .filter((m) => !exclude.has(m) && !isPreviewModel(m) && re.test(m))
    .slice(0, 6);
}

/** Scan user-facing copy (constants.ts, components/) for stale model names per policy + built-in patterns. */
export function scanCopyModelDrift(repoPath, policy) {
  const hits = [];
  const seen = new Set(); // file:line:ruleId
  const isCommentLine = (line) => /^\s*(?:\/\/|\/\*|\*|\{\/\*)/.test(line);

  // 1. Explicit copy_expectations from model-policy.json
  for (const exp of policy?.copy_expectations ?? []) {
    if (!exp.file || !exp.stale_regex) continue;
    const full = join(repoPath, exp.file);
    if (!existsSync(full)) continue;
    let re;
    try { re = new RegExp(exp.stale_regex, "i"); } catch { continue; }
    const lines = readFileSync(full, "utf8").split("\n");
    lines.forEach((line, i) => {
      if (isCommentLine(line)) return;
      const m = line.match(re);
      if (!m) return;
      const key = `${exp.file}:${i + 1}`;
      seen.add(key);
      hits.push({
        rule_id: exp.id ?? `expectation-${exp.file}`,
        file: exp.file,
        line: i + 1,
        matched: m[0],
        replacement: exp.replacement ?? "current production model",
        reason: exp.reason ?? "Stale model copy",
        excerpt: line.trim().slice(0, 140),
      });
    });
  }

  // 2. General stale_copy_patterns across constants.ts and components/
  const patterns = (policy?.stale_copy_patterns ?? [])
    .map((p) => {
      try { return { ...p, re: new RegExp(p.regex, "i") }; } catch { return null; }
    })
    .filter(Boolean);

  if (patterns.length) {
    const targets = [];
    const constFile = join(repoPath, "constants.ts");
    if (existsSync(constFile)) targets.push(constFile);
    for (const dir of ["components", "constants"]) {
      const full = join(repoPath, dir);
      if (existsSync(full)) walkFiles(full, targets, /\.(ts|tsx)$/);
    }
    for (const full of targets) {
      const rel = relative(repoPath, full);
      const lines = readFileSync(full, "utf8").split("\n");
      lines.forEach((line, i) => {
        if (isCommentLine(line)) return;
        const lineKey = `${rel}:${i + 1}`;
        if (seen.has(lineKey)) return;
        for (const pat of patterns) {
          const m = line.match(pat.re);
          if (!m) continue;
          // Historical projects may legitimately name the model they were built with.
          if ((policy?.copy_allow ?? []).some((a) => a.file === rel && a.matched === m[0])) continue;
          seen.add(lineKey);
          hits.push({
            rule_id: pat.id ?? "stale-model-copy",
            file: rel,
            line: i + 1,
            matched: m[0],
            replacement: pat.replacement ?? "current production model",
            reason: `User-facing copy mentions stale model "${m[0]}"`,
            excerpt: line.trim().slice(0, 140),
          });
          break;
        }
      });
    }
  }
  return hits;
}

export const DEFAULT_CHAT_LEAK_PATTERNS = [
  {
    id: "leak-understand-system-instruction",
    regex: "I understand the system instruction",
    severity: "high",
    reason: "Chat reply echoed system-instruction acknowledgement",
  },
  {
    id: "leak-acknowledge-system-instruction",
    regex: "acknowledge this system instruction",
    severity: "high",
    reason: "Chat reply leaked internal system-instruction acknowledgement prompt",
  },
  {
    id: "leak-ready-to-help-guidelines",
    regex: "ready to help you according to those guidelines",
    severity: "high",
    reason: "Chat reply echoed canned system-instruction readiness text",
  },
];

/**
 * Check a live chat reply for leaked system-instruction acknowledgements using
 * chat_leak_patterns from scripts/model-policy.json (falling back to built-in defaults).
 * Returns the first leak match or null when the reply is clean.
 */
export function detectChatInstructionLeak(replyText, policy) {
  const text = String(replyText ?? "");
  if (!text.trim()) return null;
  const patterns = Array.isArray(policy?.chat_leak_patterns)
    ? policy.chat_leak_patterns
    : DEFAULT_CHAT_LEAK_PATTERNS;
  for (const pat of patterns) {
    if (!pat?.regex) continue;
    let re;
    try { re = new RegExp(pat.regex, "i"); } catch { continue; }
    const m = text.match(re);
    if (!m) continue;
    const sev = Object.prototype.hasOwnProperty.call(SEVERITY_RANK, pat.severity) ? pat.severity : "high";
    const idx = m.index ?? 0;
    const start = Math.max(0, idx - 40);
    const end = Math.min(text.length, idx + m[0].length + 60);
    return {
      rule_id: pat.id ?? "chat-instruction-leak",
      severity: sev,
      matched: m[0],
      reason: pat.reason ?? "Chat reply leaked internal system instruction text",
      excerpt: text.slice(start, end).replace(/\s+/g, " ").trim(),
    };
  }
  return null;
}

/** Build the urgent site-watch finding emitted when a demo chat reply leaks system-instruction text. */
export function buildChatLeakFinding(probeId, leak) {
  return {
    id: `demo:${probeId}:system-instruction-leak`,
    category: "demos",
    severity: Object.prototype.hasOwnProperty.call(SEVERITY_RANK, leak?.severity) ? leak.severity : "high",
    title: `Live chat ${probeId} leaked system-instruction text ("${leak?.matched ?? "unknown"}")`,
    detail: `${leak?.reason ?? "Chat reply leaked internal system instruction text"}; excerpt: ${leak?.excerpt ?? ""}`,
    fix: "Pass system instructions via GenerateContentConfig(system_instruction=...) with role-tagged contents (never fake acknowledge priming).",
    files: ["backend/gemini_service.py", "constants/projectChatDetails.ts", "scripts/model-policy.json"],
  };
}

// ---------------------------------------------------------------- project catalog derivation
export function normalizeH1(s) {
  return String(s ?? "")
    .replace(/[\s.]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** Parse public/_redirects for 301/308 mappings: targetPath -> [sourcePaths] (non-wildcard). */
export function parseRedirectsFile(repoPath) {
  const map = new Map();
  const p = join(repoPath, "public/_redirects");
  if (!existsSync(p)) return map;
  for (const raw of readFileSync(p, "utf8").split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 3) continue;
    const [from, to, codeStr] = parts;
    const code = Number(codeStr);
    if ((code === 301 || code === 308) && !from.includes("*") && !from.includes(":") && !from.endsWith("/")) {
      if (!map.has(to)) map.set(to, []);
      map.get(to).push({ from, code });
    }
  }
  return map;
}

/** Route/behavior overrides for custom interactive projects; slugs still come from constants.ts at runtime. */
const PROJECT_SPECS = {
  "supreme-metric": {
    path: "/supreme-metric",
    expectedH1: "Supreme Metric",
    kind: "iframe",
    extraPaths: ["/embed/supreme-metric/"],
    embedNoindexPath: "/embed/supreme-metric/",
  },
  homer: {
    path: "/homer",
    expectedH1: "Homer",
    kind: "homer_play",
  },
  "agent-to-ui": {
    path: "/project/agent-to-ui",
    expectedH1: "Agent to UI",
    kind: "a2ui_sse",
  },
  "fortune-agent": {
    path: "/project/fortune-agent",
    expectedH1: "Fortune Agent",
    kind: "fortune_sse",
    extraPaths: [
      "/project/fortune-agent/explore",
      "/project/fortune-agent/compatibility",
      "/project/fortune-agent/lucky-day",
      "/project/fortune-agent/luck-draw",
      "/project/fortune-agent/custom-wish",
    ],
  },
  "linkedin-photo": {
    path: "/project/linkedin-photo",
    expectedH1: "The Headshot Studio",
    kind: "headshot_analyze",
  },
  "next-gen-analytics-agent": {
    path: "/project/next-gen-analytics-agent",
    expectedH1: "Next Gen Analytics",
    kind: "conv_analytics_sse",
  },
  "llm-invoice-processor": {
    kind: "gemini_chat_primary",
  },
  "goggins-gpt": {
    kind: "gemini_chat_plus_tts",
  },
};

/**
 * Derive the full project catalog directly from constants.ts at runtime (no hard-coded slug list)
 * plus /consult. Any new project added to constants.ts is automatically covered.
 */
/** Evaluate a data-only `export const NAME: Type = {...}` module (e.g. constants split out of constants.ts). */
function loadSplitRecord(repoPath, relFile, constName) {
  const file = join(repoPath, relFile);
  if (!existsSync(file)) return {};
  try {
    const js = readFileSync(file, "utf8")
      .replace(/^\s*import\b[^;]+;\s*$/gm, "")
      .replace(/^\s*export\s+interface\s+\w+\s*\{[\s\S]*?^\}\s*$/gm, "")
      .replace(new RegExp(`export\\s+const\\s+${constName}\\s*:\\s*[^=]+=`), `const ${constName} =`)
      + `\n;${constName};`;
    const out = vm.runInNewContext(js, Object.create(null), { timeout: 1000 });
    return out && typeof out === "object" ? out : {};
  } catch {
    return {};
  }
}

export function extractProjectCatalog(repoPath) {
  const file = join(repoPath, "constants.ts");
  if (!existsSync(file)) throw new Error(`constants.ts not found at ${file}`);
  const src = readFileSync(file, "utf8");
  const redirects = parseRedirectsFile(repoPath);

  let projectYears = null;
  try {
    // Strip TypeScript import-type statements and export type annotation, then evaluate data in an empty VM context.
    const js = src
      .replace(/^\s*import\s+type\b[^;]+;\s*$/gm, "")
      .replace(/export\s+const\s+PROJECT_DATA\s*:\s*[^=]+=/, "const PROJECT_DATA =")
      + "\n;PROJECT_DATA;";
    projectYears = vm.runInNewContext(js, Object.create(null), { timeout: 1000 });
  } catch {
    // Regex fallback if constants.ts ever gains non-literal TypeScript expressions.
    projectYears = [];
    const blocks = [...src.matchAll(/\{\s*id:\s*['"]([a-z0-9-]+)['"][\s\S]*?title:\s*['"`]([^'"`]+)['"`]/g)];
    projectYears.push({
      year: null,
      projects: blocks.map((m) => ({
        id: m[1],
        title: m[2],
        contentHtml: "",
        systemInstruction: "",
      })),
    });
  }

  // Chat instructions and legacy HTML may live in split modules (perf route-splitting, 2026-12).
  const chatDetails = loadSplitRecord(repoPath, "constants/projectChatDetails.ts", "PROJECT_CHAT_DETAILS");
  const legacyHtml = loadSplitRecord(repoPath, "constants/projectLegacyHtml.ts", "PROJECT_LEGACY_HTML");

  const catalog = [];
  for (const group of projectYears ?? []) {
    for (const p of group.projects ?? []) {
      if (!p?.id) continue;
      const spec = PROJECT_SPECS[p.id] ?? {};
      const contentHtml = p.contentHtml || legacyHtml[p.id] || "";
      const systemInstruction = p.systemInstruction || chatDetails[p.id]?.systemInstruction || "";
      const hasContentHtml = Boolean(String(contentHtml).trim().length > 0);
      const hasSystemInstruction = Boolean(String(systemInstruction).trim().length > 0);
      const path = spec.path ?? `/project/${p.id}`;
      const kind = spec.kind ?? (hasContentHtml ? "static_legacy" : hasSystemInstruction ? "gemini_chat_shared" : "static_custom");
      const mediaUrls = [...new Set([p.coverUrl, p.videoUrl].filter((u) => typeof u === "string" && u.trim()))];
      catalog.push({
        slug: p.id,
        title: p.title ?? p.id,
        year: group.year ?? null,
        path,
        expectedH1: spec.expectedH1 ?? p.title ?? p.id,
        kind,
        hasContentHtml,
        hasSystemInstruction,
        mediaUrls,
        extraPaths: spec.extraPaths ?? [],
        embedNoindexPath: spec.embedNoindexPath ?? null,
        canonicalAliases: spec.canonicalAliases ?? {},
        legacyRedirects: redirects.get(path) ?? [],
        isCatalogProject: true,
      });
    }
  }

  // Always include /consult (revenue path).
  catalog.push({
    slug: "consult",
    title: "Consult / Booking",
    year: null,
    path: "/consult",
    expectedH1: "Book the right conversation",
    kind: "intake_booking",
    hasContentHtml: false,
    hasSystemInstruction: false,
    mediaUrls: [],
    extraPaths: [],
    embedNoindexPath: null,
    canonicalAliases: {},
    legacyRedirects: redirects.get("/consult") ?? [],
    isCatalogProject: false,
  });

  return catalog;
}

/** Extract a key from A2UI dataModelUpdate contents (supports A2UI array-of-entries or plain object). */
export function a2uiEntryValue(contents, key) {
  if (!contents) return undefined;
  if (Array.isArray(contents)) {
    const entry = contents.find((c) => c && c.key === key);
    if (!entry) return undefined;
    if ("valueBoolean" in entry) return entry.valueBoolean;
    if ("valueString" in entry) return entry.valueString;
    if ("valueNumber" in entry) return entry.valueNumber;
    if ("valueMap" in entry) return entry.valueMap;
    if ("value" in entry) return entry.value;
    return undefined;
  }
  if (typeof contents === "object") return contents[key];
  return undefined;
}

/** Build the ordered demo execution plan dynamically from the derived catalog. */
export function buildDemoPlan(catalog, { includeExpensive = false, spendCapUsd } = {}) {
  const cap = Number.isFinite(spendCapUsd) ? spendCapUsd : (includeExpensive ? 0.25 : 0.05);
  const sharedGeminiSlugs = catalog
    .filter((p) => p.kind === "gemini_chat_shared" || p.kind === "gemini_chat_primary" || p.kind === "gemini_chat_plus_tts")
    .map((p) => p.slug);
  const primaryGeminiSlug = catalog.find((p) => p.kind === "gemini_chat_primary")?.slug ?? sharedGeminiSlugs[0] ?? "llm-invoice-processor";

  const probes = [
    {
      id: "homer",
      slug: "homer",
      kind: "homer_play",
      billable: true,
      expensive: false,
      est_cost_usd: 0.00011,
      quota_scope: null,
      quota_needed: 0,
      covers_slugs: ["homer"],
      endpoints: [
        "POST /api/homer/play (mcp.list_tools)",
        "POST /api/homer/play (mcp.call_tool:todo_list)",
        "POST /api/homer/play (scheduler.query)",
        "POST /api/homer/memory-search",
      ],
    },
    {
      id: "agent-to-ui",
      slug: "agent-to-ui",
      kind: "a2ui_sse",
      billable: true,
      expensive: false,
      est_cost_usd: 0.003,
      quota_scope: "chat",
      quota_needed: 4,
      covers_slugs: ["agent-to-ui"],
      endpoints: [
        "GET /api/dash/catalog",
        "POST /api/dash/create",
        "GET /api/dash/{id}/stream (SSE)",
        "DELETE /api/dash/{id}",
      ],
    },
    {
      id: "fortune-agent",
      slug: "fortune-agent",
      kind: "fortune_sse",
      billable: true,
      expensive: false,
      est_cost_usd: 0.004,
      quota_scope: "fortune_create",
      quota_needed: 1,
      covers_slugs: ["fortune-agent"],
      endpoints: [
        "POST /api/fortune/create (focus=luck_cycle:career:1y)",
        "GET /api/fortune/{id}/stream (SSE)",
        "GET /api/fortune/{id} (replay)",
      ],
    },
    {
      id: "linkedin-photo",
      slug: "linkedin-photo",
      kind: "headshot_analyze",
      billable: true,
      expensive: false,
      est_cost_usd: 0.0007,
      quota_scope: null,
      quota_needed: 0,
      covers_slugs: ["linkedin-photo"],
      endpoints: [
        "GET /api/headshot-studio/prompts",
        "GET /api/headshot-studio/credits (expect 401)",
        "POST /api/headshot-studio/analyze (multipart smoke-portrait.jpg)",
      ],
    },
    {
      id: "next-gen-analytics-agent",
      slug: "next-gen-analytics-agent",
      kind: "conv_analytics_sse",
      billable: true,
      expensive: false,
      est_cost_usd: 0.0025,
      quota_scope: "conversational_analytics",
      quota_needed: 1,
      covers_slugs: ["next-gen-analytics-agent"],
      endpoints: [
        "GET /api/conv-analytics/health",
        "POST /api/conv-analytics/stream (SSE, no DELETE)",
      ],
    },
    {
      id: primaryGeminiSlug,
      slug: primaryGeminiSlug,
      kind: "gemini_chat_primary",
      billable: true,
      expensive: false,
      est_cost_usd: 0.0008,
      quota_scope: null,
      quota_needed: 0,
      covers_slugs: sharedGeminiSlugs,
      endpoints: [
        "POST /api/gemini/chat/create",
        "GET /api/gemini/chat/stream (SSE)",
        "DELETE /api/gemini/chat/{id}",
      ],
    },
    {
      id: "consult",
      slug: "consult",
      kind: "intake_booking",
      billable: true,
      expensive: false,
      est_cost_usd: 0.009,
      quota_scope: null,
      quota_needed: 0,
      covers_slugs: ["consult"],
      endpoints: [
        "GET /api/booking/slots?date=<tomorrow-PT>&session_type=30",
        "POST /api/intake/message (1 turn, 0 DB writes)",
      ],
    },
    {
      id: "goggins-gpt:tts",
      slug: "goggins-gpt",
      kind: "tts_expensive",
      billable: true,
      expensive: true,
      gated: !includeExpensive,
      est_cost_usd: 0.002,
      quota_scope: null,
      quota_needed: 0,
      covers_slugs: ["goggins-gpt"],
      endpoints: ["POST /api/tts (audio/mpeg > 1 KB; gated by --include-expensive)"],
    },
    {
      id: "linkedin-photo:generate",
      slug: "linkedin-photo",
      kind: "headshot_generate_expensive",
      billable: true,
      expensive: true,
      gated: !includeExpensive,
      est_cost_usd: 0.157,
      quota_scope: null,
      quota_needed: 0,
      covers_slugs: ["linkedin-photo"],
      endpoints: ["POST /api/headshot-studio/generate (gated by --include-expensive + HEADSHOT_TEST_JWT)"],
    },
  ];

  const activeProbes = probes.filter((p) => !p.gated);
  const plannedEstCostUsd = Number(activeProbes.reduce((sum, p) => sum + p.est_cost_usd, 0).toFixed(5));

  return {
    spend_cap_usd: cap,
    include_expensive: includeExpensive,
    planned_est_cost_usd: plannedEstCostUsd,
    probes,
  };
}

/** Sort regressions so high-severity and models/demos/projects always lead. */
export function prioritizeRegressions(regs) {
  return [...(regs ?? [])].sort((a, b) => {
    const sevDiff = (SEVERITY_RANK[b.severity] ?? 0) - (SEVERITY_RANK[a.severity] ?? 0);
    if (sevDiff !== 0) return sevDiff;
    const catDiff = (CATEGORY_PRIORITY[a.category] ?? 99) - (CATEGORY_PRIORITY[b.category] ?? 99);
    if (catDiff !== 0) return catDiff;
    return String(a.id ?? "").localeCompare(String(b.id ?? ""));
  });
}

/** Compact KPI label for the Model Freshness tile in section.html / report.md. */
export function computeModelsStatus({ total, high, actionableUpdates, flagged }) {
  if (!total) return "not run";
  if (high > 0) return `${high} high${actionableUpdates ? ` · ${actionableUpdates} upd` : ""}`;
  if (actionableUpdates > 0) return `${total} ok · ${actionableUpdates} upd`;
  if (flagged > 0) return `${total} ok · ${flagged} note${flagged > 1 ? "s" : ""}`;
  return `${total}/${total} fresh`;
}

// ---------------------------------------------------------------- fs walk helper
function walkFiles(dir, out = [], extRe = /\.(py|ts|tsx|js|mjs|json|ya?ml|toml|sh)$/) {
  let entries = [];
  try { entries = readdirSync(dir); } catch { return out; }
  for (const name of entries) {
    if (["node_modules", "__pycache__", ".venv", "venv", "tests", "test", ".pytest_cache", "certs", "dist", "dist-ssr", "fixtures"].includes(name) || name.startsWith(".")) continue;
    const p = join(dir, name);
    let st; try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) walkFiles(p, out, extRe);
    else if (extRe.test(name) && st.size < 2_000_000) out.push(p);
  }
  return out;
}

// ---------------------------------------------------------------- secrets / redaction
function readEnvFile(path) {
  const env = {};
  if (!path || !existsSync(path)) return env;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[m[1]] = v;
  }
  return env;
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
  return latin.length + cjk.length;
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
function stableAssetPath(url) {
  return pathOf(url).replace(/[-.][A-Za-z0-9_]{8,}(?=\.[a-z0-9]+$)/i, "");
}

function tomorrowPacificIso() {
  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(tomorrow);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

// ---------------------------------------------------------------- single-flight lock
function acquireSingleFlightLock(lockDir, staleMs = 15 * 60 * 1000) {
  const tryMkdir = () => {
    mkdirSync(lockDir);
    writeFileSync(join(lockDir, "owner.json"), JSON.stringify({ pid: process.pid, started_at: new Date().toISOString() }) + "\n");
    return true;
  };
  try {
    return { acquired: tryMkdir(), reason: null };
  } catch (e) {
    if (e?.code !== "EEXIST") return { acquired: false, reason: e?.message ?? String(e) };
    // Check if existing lock is stale (dead PID or older than staleMs).
    try {
      const ownerPath = join(lockDir, "owner.json");
      let stale = false;
      if (existsSync(ownerPath)) {
        const owner = JSON.parse(readFileSync(ownerPath, "utf8"));
        const age = Date.now() - Date.parse(owner.started_at ?? 0);
        if (age > staleMs) stale = true;
        else if (Number.isInteger(owner.pid)) {
          try { process.kill(owner.pid, 0); } catch { stale = true; }
        }
      } else {
        const st = statSync(lockDir);
        if (Date.now() - st.mtimeMs > staleMs) stale = true;
      }
      if (stale) {
        rmSync(lockDir, { recursive: true, force: true });
        return { acquired: tryMkdir(), reason: "reclaimed_stale_lock" };
      }
    } catch { /* fall through */ }
    return { acquired: false, reason: `lock held at ${lockDir}` };
  }
}

function releaseSingleFlightLock(lockDir) {
  try { rmSync(lockDir, { recursive: true, force: true }); } catch { /* ignore */ }
}

// ---------------------------------------------------------------- sweep runner
export async function runSweep(args) {
  const BASE = (args.base ?? "https://yanqing.app").replace(/\/$/, "");
  const API = (args.api ?? "https://portfolio-api.yanqing.app").replace(/\/$/, "");
  const DEMO_API = (args.demoApi ?? "http://127.0.0.1:18100").replace(/\/$/, "");
  const REPO = resolve(args.repo ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
  const ENV_FILE = args.envFile ?? join(REPO, "backend/.env.production");
  const POLICY_FILE = args.policy ?? join(REPO, "scripts/model-policy.json");
  const LOCK_DIR = args.lockDir ?? "/tmp/yanqing-app-watch-demos.lock";
  const BASE_HOST = new URL(BASE).host;

  let cachedPolicy = null;
  function getPolicy() {
    if (cachedPolicy) return cachedPolicy;
    const empty = {
      pins: {},
      watch_families: {},
      copy_expectations: [],
      stale_copy_patterns: [],
      chat_leak_patterns: DEFAULT_CHAT_LEAK_PATTERNS,
    };
    if (!existsSync(POLICY_FILE)) {
      cachedPolicy = empty;
      return cachedPolicy;
    }
    try {
      cachedPolicy = JSON.parse(readFileSync(POLICY_FILE, "utf8"));
    } catch (e) {
      fail("policy", e);
      cachedPolicy = empty;
    }
    return cachedPolicy;
  }

  const shouldRun = (name) => !args.skip.has(name) && (!args.only || args.only.has(name));

  // Only read provider env file if models stage will run.
  const providerEnv = shouldRun("models") ? readEnvFile(ENV_FILE) : {};
  const SECRETS = [
    providerEnv.CLAUDE_API_KEY,
    providerEnv.ANTHROPIC_API_KEY,
    providerEnv.OPENAI_API_KEY,
    providerEnv.GEMINI_API_KEY,
    providerEnv.GOOGLE_API_KEY,
    providerEnv.ELEVEN_LABS_API_KEY,
    process.env.PSI_API_KEY,
    process.env.HEADSHOT_TEST_JWT,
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

  /** One HTTP request without following redirects. Counts raw (on-the-wire body) bytes. Never retries. */
  function rawRequest(url, { method = "GET", headers = {}, timeout = 20000, body, maxBytes = 40 * 1024 * 1024 } = {}) {
    return new Promise((resolvePromise) => {
      let u;
      try { u = new URL(url); } catch (e) { resolvePromise({ url, status: 0, error: `bad url: ${e.message}`, headers: {}, rawBytes: 0, body: Buffer.alloc(0) }); return; }
      const fn = u.protocol === "http:" ? httpRequest : httpsRequest;
      const started = Date.now();
      const req = fn(u, { method, headers: { "user-agent": UA, "accept-encoding": "br, gzip", ...headers }, timeout }, (res) => {
        const chunks = [];
        let size = 0;
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          const raw = Buffer.concat(chunks);
          resolvePromise({
            url, status: res.statusCode ?? 0, headers: res.headers, rawBytes: size, ms: Date.now() - started,
            body: decodeBody(raw, res.headers["content-encoding"]), truncated: size > maxBytes,
          });
        };
        res.on("data", (c) => {
          size += c.length;
          if (size <= maxBytes) chunks.push(c);
          else res.destroy();
        });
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
    return { status: res.status, json, error: res.error, ms: res.ms, headers: res.headers };
  }

  /** Minimal SSE reader over Node http/https: aborts cleanly on terminal predicate or deadline, never retries. */
  function readSse(url, { method = "GET", headers = {}, body, timeoutMs = 90000, onEvent } = {}) {
    return new Promise((resolvePromise) => {
      let u;
      try { u = new URL(url); } catch (e) { resolvePromise({ status: 0, events: [], done: false, error: `bad url: ${e.message}`, ms: 0 }); return; }
      const fn = u.protocol === "http:" ? httpRequest : httpsRequest;
      const started = Date.now();
      const events = [];
      let buf = "";
      let settled = false;
      let statusCode = 0;

      const finish = (result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolvePromise({ status: statusCode, events, ms: Date.now() - started, ...result });
      };

      const req = fn(u, {
        method,
        headers: {
          "user-agent": UA,
          accept: "text/event-stream",
          "accept-encoding": "identity",
          ...headers,
        },
      }, (res) => {
        statusCode = res.statusCode ?? 0;
        if (statusCode < 200 || statusCode >= 300) {
          const errChunks = [];
          res.on("data", (c) => { if (errChunks.length < 16) errChunks.push(c); });
          res.on("end", () => finish({ done: false, error: redact(`http_${statusCode}: ${Buffer.concat(errChunks).toString("utf8").slice(0, 160)}`) }));
          res.on("error", (e) => finish({ done: false, error: redact(e.message) }));
          return;
        }
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          buf += chunk;
          const frames = buf.split(/\r?\n\r?\n/);
          buf = frames.pop() ?? "";
          for (const frame of frames) {
            for (const line of frame.split(/\r?\n/)) {
              if (!line.startsWith("data:")) continue;
              const raw = line.slice(5).trim();
              if (!raw) continue;
              try {
                const parsed = JSON.parse(raw);
                events.push(parsed);
                if (onEvent?.(parsed) === "stop") {
                  req.destroy();
                  finish({ done: true });
                  return;
                }
              } catch { /* ignore heartbeat/non-json */ }
            }
          }
        });
        res.on("end", () => finish({ done: false }));
        res.on("error", (e) => finish({ done: false, error: redact(e.message) }));
      });

      const timer = setTimeout(() => {
        req.destroy(new Error("sse_timeout"));
        finish({ done: false, error: "sse_timeout" });
      }, timeoutMs);

      req.on("error", (e) => finish({ done: false, error: redact(e.message) }));
      if (body) req.write(body);
      req.end();
    });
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
    if (!Object.prototype.hasOwnProperty.call(SEVERITY_RANK, f.severity)) throw new Error(`bad severity ${f.severity}`);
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

  // ================================================================ STAGE 1: MODEL FRESHNESS
  const DEPRECATION_PAGES = {
    google: ["https://ai.google.dev/gemini-api/docs/deprecations.md.txt", "https://ai.google.dev/gemini-api/docs/deprecations"],
    anthropic: ["https://platform.claude.com/docs/en/about-claude/model-deprecations", "https://docs.anthropic.com/en/docs/about-claude/model-deprecations"],
    openai: ["https://developers.openai.com/api/docs/deprecations", "https://platform.openai.com/docs/deprecations"],
  };

  const modelReport = {
    policy_path: existsSync(POLICY_FILE) ? relative(REPO, POLICY_FILE) : null,
    runtime_env_source: null,
    runtime_overrides: {},
    providers: {},
    deprecation_sources: {},
    provider_health: null,
    models: [],
    copy_drift: [],
  };

  const modelUpdates = {
    actionable: [],
    pinned: [],
    deprecated: [],
    not_found: [],
    preview: [],
    copy_drift_count: 0,
    count_actionable: 0,
    count_actionable_prod: 0,
  };

  function extractModels() {
    const uses = new Map(); // id -> [{file, line}]
    const dirRoots = ["backend", "scripts", "functions", "components", "services", "lib", "ssr"];
    const fileRoots = ["constants.ts", "App.tsx"];
    const files = [];
    for (const r of dirRoots) {
      const full = join(REPO, r);
      if (existsSync(full)) walkFiles(full, files);
    }
    for (const f of fileRoots) {
      const full = join(REPO, f);
      if (existsSync(full)) files.push(full);
    }
    for (const file of files) {
      const rel = relative(REPO, file);
      if (rel === "scripts/site-watch.mjs" || rel === "scripts/model-policy.json") continue;
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, i) => {
        for (const m of line.matchAll(MODEL_RE)) {
          const id = m[1];
          if (!uses.has(id)) uses.set(id, []);
          uses.get(id).push({ file: rel, line: i + 1 });
        }
      });
    }

    // Prefer live Omarchy container env overrides when supplied; fall back to local --env-file.
    let runtimeRaw = null;
    if (args.runtimeModels && existsSync(args.runtimeModels)) {
      try {
        runtimeRaw = JSON.parse(readFileSync(args.runtimeModels, "utf8"));
        modelReport.runtime_env_source = "live_container";
      } catch (e) {
        fail("runtime-models", e);
      }
    }
    const safeRuntime = runtimeRaw
      ? filterRuntimeModelEnv(runtimeRaw)
      : filterRuntimeModelEnv(providerEnv);
    if (!modelReport.runtime_env_source) {
      modelReport.runtime_env_source = existsSync(ENV_FILE) ? "local_env_file" : "none";
    }
    modelReport.runtime_overrides = safeRuntime;
    const envLabel = modelReport.runtime_env_source === "live_container"
      ? "omarchy:portfolio-backend env"
      : relative(REPO, ENV_FILE);
    for (const [k, v] of Object.entries(safeRuntime)) {
      if (!uses.has(v)) uses.set(v, []);
      uses.get(v).push({ file: `${envLabel} (${k})`, line: null });
    }
    return uses;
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
        models.push(...(r.json?.data ?? []).map((m) => m.id));
        if (!r.json?.has_more) break;
        after = r.json.last_id;
      }
      return { status: "ok", models };
    }
    if (provider === "openai") {
      const key = providerEnv.OPENAI_API_KEY;
      if (!key) return { status: "no-key", models: [] };
      const r = await jsonRequest("https://api.openai.com/v1/models", { headers: { authorization: `Bearer ${key}` } });
      if (r.status !== 200) return { status: `http-${r.status}`, error: redact(r.json?.error?.message ?? r.error), models: [] };
      return { status: "ok", models: (r.json?.data ?? []).map((m) => m.id) };
    }
    if (provider === "elevenlabs") {
      const key = providerEnv.ELEVEN_LABS_API_KEY;
      if (!key) return { status: "no-key", models: [] };
      const r = await jsonRequest("https://api.elevenlabs.io/v1/models", { headers: { "xi-api-key": key } });
      if (r.status !== 200 || !Array.isArray(r.json)) {
        return { status: `http-${r.status}`, error: redact(r.json?.detail?.message ?? r.error ?? "bad shape"), models: [] };
      }
      // Free ($0) subscription quota check (status only — never persist raw account body or balance).
      let quotaStatus = "unknown";
      const sub = await jsonRequest("https://api.elevenlabs.io/v1/user/subscription", { headers: { "xi-api-key": key } });
      if (sub.status === 200 && sub.json && typeof sub.json === "object") {
        const used = sub.json.character_count;
        const limit = sub.json.character_limit;
        const over = sub.json.can_extend_character_limit || sub.json.allowed_to_extend;
        quotaStatus = (typeof used === "number" && typeof limit === "number" && used >= limit && !over)
          ? "quota_or_billing"
          : "ok";
      } else {
        quotaStatus = `http-${sub.status}`;
      }
      return { status: "ok", models: r.json.map((m) => m.model_id).filter(Boolean), quota_status: quotaStatus };
    }
    const key = providerEnv.GEMINI_API_KEY || providerEnv.GOOGLE_API_KEY;
    if (!key) return { status: "no-key", models: [] };
    const models = [];
    let token = null;
    for (let i = 0; i < 10; i++) {
      const r = await jsonRequest(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`, { headers: { "x-goog-api-key": key } });
      if (r.status !== 200) return { status: `http-${r.status}`, error: redact(r.json?.error?.message ?? r.error), models };
      models.push(...(r.json?.models ?? []).map((m) => m.name.replace(/^models\//, "")));
      token = r.json?.nextPageToken;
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
    if (provider === "elevenlabs") {
      // ElevenLabs has no single-model GET endpoint; absence from a 200 /v1/models list is treated as 404.
      return 404;
    }
    return (await jsonRequest(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(id)}`, { headers: { "x-goog-api-key": providerEnv.GEMINI_API_KEY || providerEnv.GOOGLE_API_KEY } })).status;
  }

  /** Probe GA + preview Gemini text models (1-token) because listed GA IDs can still 404 on generate. */
  async function probeGeminiGenerate(id) {
    const key = providerEnv.GEMINI_API_KEY || providerEnv.GOOGLE_API_KEY;
    if (!key) return null;
    if (/embedding|image|imagen|tts|live|audio|veo|lyria/i.test(id)) return null;
    // Flash/Lite models accept thinkingLevel="minimal"; Pro thinking models reject "minimal" (HTTP 400).
    const generationConfig = /flash|lite/i.test(id)
      ? { maxOutputTokens: 1, thinkingConfig: { thinkingLevel: "minimal" } }
      : { maxOutputTokens: 1 };
    const r = await jsonRequest(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(id)}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "ok" }] }],
        generationConfig,
      }),
      timeout: 30000,
    });
    return {
      status: r.status,
      served_as: r.json?.modelVersion ?? null,
      ms: r.ms,
      error: r.status >= 400 ? redact(r.json?.error?.message ?? r.error) : null,
    };
  }

  async function deprecationRows(provider) {
    const urls = DEPRECATION_PAGES[provider];
    if (!urls) return { status: "n/a", source: null, row_count: 0, rows: [] };
    let emptySource = null;
    for (const url of urls) {
      const r = await follow(url, { headers: { accept: "text/plain, text/html", "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36" } });
      if (r.status !== 200) continue;
      const bodyText = r.body.toString("utf8");
      const rows = parseDeprecationTables(bodyText);
      if (rows.length > 0) return { status: "ok", source: r.finalUrl || url, row_count: rows.length, rows };
      emptySource = r.finalUrl || url;
    }
    if (emptySource) return { status: "empty-table", source: emptySource, row_count: 0, rows: [] };
    return { status: "unavailable", source: urls[0], row_count: 0, rows: [] };
  }

  function ingestProviderHealth() {
    if (!args.providerHealth || !existsSync(args.providerHealth)) return;
    try {
      const raw = JSON.parse(readFileSync(args.providerHealth, "utf8"));
      const providers = Array.isArray(raw.providers)
        ? raw.providers.map((p) => ({
            provider: p.provider,
            status: p.status,
            probe: p.probe,
            http_status: p.http_status ?? null,
            latency_ms: p.latency_ms ?? null,
          }))
        : [];
      modelReport.provider_health = {
        overall: raw.overall ?? "unknown",
        checked_at: raw.checked_at ?? null,
        providers,
      };
      const AI_PROVIDERS = new Set(["openai", "gemini", "anthropic", "elevenlabs"]);
      const DEGRADED = new Set(["missing", "invalid_auth", "forbidden_scope", "quota_or_billing", "rate_limited", "rate_limited_or_quota"]);
      for (const p of providers) {
        if (p.status === "ok") continue;
        const sev = (AI_PROVIDERS.has(p.provider) && DEGRADED.has(p.status)) ? "high" : "medium";
        add({
          id: `provider-health:${p.provider}:${p.status}`,
          category: "models",
          severity: sev,
          title: `Live container provider_health: ${p.provider} is ${p.status} (${p.probe}, HTTP ${p.http_status ?? "n/a"})`,
          detail: `checked_at ${raw.checked_at ?? "unknown"}`,
          fix: `Verify ${p.provider} credentials/quota inside Omarchy portfolio-backend container.`,
          files: ["backend/provider_health.py", "backend/.env.production"],
        });
      }
    } catch (e) {
      fail("provider-health", e);
    }
  }

  async function checkModels() {
    const policy = getPolicy();

    const uses = extractModels();
    const byProvider = { anthropic: [], openai: [], google: [], elevenlabs: [] };
    for (const id of uses.keys()) byProvider[providerOf(id)].push(id);

    for (const provider of Object.keys(byProvider)) {
      if (!byProvider[provider].length) continue;
      const listed = await listProviderModels(provider);
      modelReport.providers[provider] = {
        status: listed.status,
        count: listed.models.length,
        ...(listed.quota_status ? { quota_status: listed.quota_status } : {}),
        ...(listed.error ? { error: listed.error } : {}),
      };
      if (listed.status !== "ok") {
        add({
          id: `model-provider:${provider}:unavailable`,
          category: "models",
          severity: "medium",
          title: `Could not list ${provider} models (${listed.status})`,
          detail: listed.error,
          fix: "Check the provider key in backend/.env.production.",
          files: ["backend/.env.production"],
        });
      }
      if (provider === "elevenlabs" && listed.quota_status === "quota_or_billing") {
        add({
          id: "model-provider:elevenlabs:quota",
          category: "models",
          severity: "high",
          title: "ElevenLabs character quota exhausted (quota_or_billing)",
          detail: "Affects goggins-gpt (/api/tts) and Homer Voice tab.",
          fix: "Check ElevenLabs subscription quota / billing.",
          files: ["backend/tts.py", "backend/homer_play/handlers/voice.py"],
        });
      }

      const dep = await deprecationRows(provider);
      modelReport.deprecation_sources[provider] = {
        status: dep.status,
        source: dep.source ?? null,
        row_count: dep.row_count,
      };
      if (dep.status === "empty-table" || dep.status === "unavailable") {
        add({
          id: `model-dep-parser:${provider}:${dep.status}`,
          category: "models",
          severity: "low",
          title: `${provider} deprecation page parser returned ${dep.status} (${dep.row_count} rows)`,
          detail: dep.source,
          fix: "Update deprecationRows() in scripts/site-watch.mjs for changed/JS-rendered docs markup.",
          files: ["scripts/site-watch.mjs"],
        });
      }

      const listedSet = new Set(listed.models);
      for (const id of byProvider[provider].sort()) {
        const locations = uses.get(id);
        const files = [...new Set(locations.map((l) => (l.line ? `${l.file}:${l.line}` : l.file)))];
        const fileList = files
          .slice(0, 6)
          .map((f) => f.replace(/:\d+$/, ""))
          .filter((f) => !f.includes("("))
          .filter((v, i, a) => a.indexOf(v) === i);
        const isProdRoute = files.some((f) =>
          f.startsWith("backend/") || f.startsWith("functions/") || f.startsWith("omarchy:") || f.includes(".env.production")
        );
        const preview = isPreviewModel(id);
        const entry = {
          id,
          provider,
          is_prod: isProdRoute,
          locations: files.slice(0, 8),
          listed: listedSet.has(id),
          get_status: null,
          preview,
          deprecation: null,
          shutdown_date: null,
          shutdown_days: null,
          generate_probe: null,
          newer_in_family: [],
          watch_candidates: [],
          policy_pin: null,
        };

        if (listed.status === "ok" && !entry.listed) entry.get_status = await getModel(provider, id);
        // Probe ALL Gemini text models (both GA and preview) unless --no-billable is set.
        if (provider === "google" && listed.status === "ok" && !args.noBillable) {
          entry.generate_probe = await probeGeminiGenerate(id);
        }

        // Tokenize first column cleanly (strips backticks, parens, commas, slashes) and ignore Active / unscheduled rows.
        const depRow = matchDeprecationRow(dep.rows, id);
        if (depRow) {
          entry.deprecation = depRow.slice(0, 4).join(" | ").slice(0, 240);
          const sd = parseShutdownDays(depRow);
          entry.shutdown_date = sd.date;
          entry.shutdown_days = sd.days;
        }

        entry.newer_in_family = findNewerInFamily(id, listed.models);
        entry.watch_candidates = findWatchCandidates(id, provider, listed.models, policy, entry.newer_in_family);

        const pinEval = evaluateModelPolicy(id, policy);
        if (pinEval.pinned || pinEval.pin_expired) {
          entry.policy_pin = pinEval;
        }

        modelReport.models.push(entry);

        const notFound = (listed.status === "ok" && !entry.listed && entry.get_status === 404)
          || entry.generate_probe?.status === 404;
        if (notFound) {
          modelUpdates.not_found.push({ id, provider, is_prod: isProdRoute, newer_in_family: entry.newer_in_family, locations: files.slice(0, 4) });
          add({
            id: `model:${id}:not-found`,
            category: "models",
            severity: "high",
            title: `Model ${id} returns 404 at ${provider}`,
            detail: `used at ${files.slice(0, 3).join(", ")}${entry.generate_probe?.status === 404 ? " (generateContent 404)" : ""}`,
            fix: entry.newer_in_family.length
              ? `Move to ${entry.newer_in_family[0]} (newest listed in family).`
              : "Move to a live model from the provider list.",
            files: fileList,
          });
        } else if (listed.status === "ok" && !entry.listed && entry.get_status !== 200) {
          add({
            id: `model:${id}:unlisted`,
            category: "models",
            severity: "medium",
            title: `Model ${id} is not in the ${provider} model list (get ${entry.get_status})`,
            detail: `used at ${files.slice(0, 3).join(", ")}`,
            fix: "Verify the ID; switch to a listed model.",
            files: fileList,
          });
        } else if (entry.generate_probe && entry.generate_probe.status >= 400) {
          add({
            id: `model:${id}:generate-probe-failed`,
            category: "models",
            severity: entry.generate_probe.status === 410 ? "high" : "medium",
            title: `Model ${id} generate probe returned HTTP ${entry.generate_probe.status}`,
            detail: entry.generate_probe.error ?? `used at ${files.slice(0, 3).join(", ")}`,
            fix: "Inspect model request parameters / availability at Google.",
            files: fileList,
          });
        }

        if (entry.deprecation) {
          const depSev = deprecationSeverity(entry.shutdown_days);
          modelUpdates.deprecated.push({
            id,
            provider,
            is_prod: isProdRoute,
            severity: depSev,
            shutdown_date: entry.shutdown_date,
            shutdown_days: entry.shutdown_days,
            newer_in_family: entry.newer_in_family,
          });
          add({
            id: `model:${id}:deprecated`,
            category: "models",
            severity: depSev,
            title: `Model ${id} deprecated${entry.shutdown_date ? ` (shutdown ${entry.shutdown_date}, ${entry.shutdown_days}d)` : ""}`,
            detail: entry.deprecation,
            fix: entry.newer_in_family.length
              ? `Migrate to ${entry.newer_in_family[0]}.`
              : "Migrate to the provider's recommended replacement.",
            files: fileList,
          });
        }

        if (entry.preview) {
          modelUpdates.preview.push({
            id,
            provider,
            is_prod: isProdRoute,
            newer_in_family: entry.newer_in_family,
            served_as: entry.generate_probe?.served_as ?? null,
          });
          add({
            id: `model:${id}:preview`,
            category: "models",
            severity: "medium",
            title: `Preview model ${id} in use${entry.generate_probe?.served_as && entry.generate_probe.served_as !== id ? ` (served as ${entry.generate_probe.served_as})` : ""}`,
            detail: `used at ${files.slice(0, 3).join(", ")}`,
            fix: entry.newer_in_family.length
              ? `Pin GA successor ${entry.newer_in_family[0]}; preview IDs can be shut down without notice.`
              : "Pin the GA model ID once available; preview IDs can be shut down without notice.",
            files: fileList,
          });
        }

        if (pinEval.pin_expired) {
          add({
            id: `model:${id}:pin-review-due`,
            category: "models",
            severity: "low",
            title: `Intentional pin review due for ${id} (review_after ${pinEval.review_after})`,
            detail: pinEval.reason ?? "Pin review date passed in scripts/model-policy.json",
            fix: "Re-evaluate newer successors or extend review_after in scripts/model-policy.json.",
            files: ["scripts/model-policy.json", ...fileList.slice(0, 2)],
          });
        }

        if (entry.newer_in_family.length && !notFound) {
          if (pinEval.pinned) {
            modelUpdates.pinned.push({
              id,
              provider,
              is_prod: isProdRoute,
              newer_in_family: entry.newer_in_family,
              reason: pinEval.reason,
              review_after: pinEval.review_after,
            });
          } else {
            modelUpdates.actionable.push({
              id,
              provider,
              is_prod: isProdRoute,
              preview: entry.preview,
              newer_in_family: entry.newer_in_family,
              recommended: entry.newer_in_family[0],
              locations: files.slice(0, 4),
            });
            add({
              id: `model:${id}:newer-available`,
              category: "models",
              severity: isProdRoute ? "low" : "info",
              title: `${id} has newer GA successor(s): ${entry.newer_in_family.join(", ")}`,
              detail: `used at ${files.slice(0, 3).join(", ")}; check price & parameter compatibility before swapping`,
              fix: `Evaluate ${entry.newer_in_family[0]} as a like-for-like successor (or pin in scripts/model-policy.json).`,
              files: fileList,
            });
          }
        }
      }
    }

    // Ingest live container provider_health.json if supplied.
    ingestProviderHealth();

    // R4 Copy-drift check: flag stale model names in user-facing copy (constants.ts, components/).
    const copyHits = scanCopyModelDrift(REPO, policy);
    modelReport.copy_drift = copyHits;
    modelUpdates.copy_drift_count = copyHits.length;
    const groupedCopy = new Map();
    for (const h of copyHits) {
      const k = `${h.file}|${h.rule_id}`;
      if (!groupedCopy.has(k)) groupedCopy.set(k, { ...h, lines: [h.line] });
      else groupedCopy.get(k).lines.push(h.line);
    }
    for (const g of groupedCopy.values()) {
      add({
        id: `model-copy:${g.file}:${g.rule_id}`,
        category: "models",
        severity: "low",
        title: `Stale model copy "${g.matched}" in ${g.file}:${g.lines.join(",")}`,
        detail: `${g.reason}; excerpt: ${g.excerpt}`,
        fix: `Update user-facing copy to "${g.replacement}" (or mark explicitly historical).`,
        files: [g.file],
      });
    }

    modelUpdates.count_actionable = modelUpdates.actionable.length;
    modelUpdates.count_actionable_prod = modelUpdates.actionable.filter((u) => u.is_prod).length;
  }

  // ================================================================ STAGE 2: PER-PROJECT PUBLIC PAGES
  let catalog = [];
  const projectsReport = {
    catalog_count: 0,
    checked_count: 0,
    healthy_count: 0,
    pages_200_count: 0,
    projects: [],
  };

  function ensureCatalog() {
    if (!catalog.length) catalog = extractProjectCatalog(REPO);
    return catalog;
  }

  async function checkHeadOk(url) {
    let r = await follow(url, { method: "HEAD", timeout: 15000 });
    if (r.status === 405 || r.status === 0) r = await follow(url, { method: "GET", timeout: 15000, maxBytes: 64 * 1024 });
    return { url: pathOf(url), status: r.status, ok: r.status === 200 };
  }

  async function checkProjects() {
    const items = ensureCatalog();
    projectsReport.catalog_count = items.filter((p) => p.isCatalogProject).length;
    projectsReport.checked_count = items.length;

    const checked = await pool(items, 4, async (proj) => {
      const url = `${BASE}${proj.path}`;
      const res = await follow(url, { headers: { accept: "text/html" } });
      const html = res.body.toString("utf8");
      const parsed = /html/i.test(res.headers["content-type"] ?? "") || /<html/i.test(html) ? parsePage(html) : null;
      const h1s = parsed?.h1s ?? [];
      const h1 = h1s[0] ?? null;
      const h1Count = h1s.length;
      // The H1 may extend the project title (e.g. "Fortune Agent — BaZi Fortune Reading"); it must contain it.
      const h1Matches = h1Count >= 1 && normalizeH1(h1).includes(normalizeH1(proj.expectedH1));
      const expectedCanon = `${BASE}${proj.path}`;
      const canonUrl = parsed?.canonical ? new URL(parsed.canonical, url).toString() : null;
      const canonicalOk = Boolean(canonUrl && canonUrl === expectedCanon);
      const words = parsed?.words ?? 0;
      const emptyBody = words <= 20;
      const legacyOk = proj.kind !== "static_legacy" || /class=["'][^"']*\blegacy-content\b/i.test(html);
      const chatInstructionOk = !["gemini_chat_shared", "gemini_chat_primary", "gemini_chat_plus_tts"].includes(proj.kind)
        || proj.hasSystemInstruction;

      // Media HEAD checks (cover / video)
      const mediaResults = [];
      for (const m of proj.mediaUrls) {
        const abs = new URL(m, BASE).toString();
        mediaResults.push(await checkHeadOk(abs));
      }
      const mediaOk = mediaResults.every((m) => m.ok);

      // Extra paths (e.g., /supreme-metric, /embed/supreme-metric/index.html, Fortune subroutes)
      const extraResults = [];
      for (const ep of proj.extraPaths) {
        const er = await follow(`${BASE}${ep}`, { headers: { accept: "text/html" } });
        const eHtml = er.body.toString("utf8");
        const eParsed = /html/i.test(er.headers["content-type"] ?? "") || /<html/i.test(eHtml) ? parsePage(eHtml) : null;
        let ok = er.status === 200 && er.hops.length === 0;
        let note = null;
        if (proj.embedNoindexPath === ep) {
          const xRobots = String(er.headers["x-robots-tag"] ?? "");
          const hasNoindex = /noindex/i.test(eParsed?.robots ?? "") || /noindex/i.test(xRobots);
          const nonEmpty = eHtml.trim().length > 100;
          if (!hasNoindex) { ok = false; note = "missing noindex"; }
          else if (!nonEmpty) { ok = false; note = "empty embed HTML"; }
        }
        if (proj.canonicalAliases[ep] && eParsed?.canonical) {
          const aliasCanon = pathOf(new URL(eParsed.canonical, `${BASE}${ep}`).toString());
          if (aliasCanon !== proj.canonicalAliases[ep]) {
            ok = false;
            note = `canonical ${aliasCanon} != ${proj.canonicalAliases[ep]}`;
          }
        }
        extraResults.push({ path: ep, status: er.status, hops: er.hops.length, ok, ...(note ? { note } : {}) });
      }
      const extrasOk = extraResults.every((e) => e.ok);

      // Legacy 301 redirect contracts from public/_redirects
      const redirectResults = [];
      for (const rd of proj.legacyRedirects) {
        const rr = await rawRequest(`${BASE}${rd.from}`, { method: "GET" });
        const loc = rr.headers.location ? pathOf(new URL(rr.headers.location, BASE).toString()) : null;
        const ok = (rr.status === 301 || rr.status === 308) && loc === proj.path;
        redirectResults.push({ from: rd.from, status: rr.status, location: loc, ok });
      }
      const redirectsOk = redirectResults.every((r) => r.ok);

      const direct200 = res.status === 200 && res.hops.length === 0;
      const overallOk = direct200 && h1Count === 1 && h1Matches && canonicalOk && !emptyBody && legacyOk && chatInstructionOk && mediaOk && extrasOk && redirectsOk;

      return {
        slug: proj.slug,
        title: proj.title,
        path: proj.path,
        kind: proj.kind,
        status: res.status,
        hops: res.hops.length,
        ms: res.ms,
        words,
        h1_count: h1Count,
        h1: h1 ? h1.slice(0, 120) : null,
        expected_h1: proj.expectedH1,
        h1_matches: h1Matches,
        canonical_ok: canonicalOk,
        legacy_content_ok: legacyOk,
        chat_instruction_ok: chatInstructionOk,
        media: mediaResults,
        media_ok: mediaOk,
        extras: extraResults,
        extras_ok: extrasOk,
        redirects: redirectResults,
        redirects_ok: redirectsOk,
        ok: overallOk,
      };
    });

    projectsReport.projects = checked;
    projectsReport.pages_200_count = checked.filter((p) => p.status === 200 && p.hops === 0).length;
    projectsReport.healthy_count = checked.filter((p) => p.ok).length;

    for (const p of checked) {
      if (p.status !== 200) {
        add({
          id: `project:${p.slug}:status`,
          category: "projects",
          severity: "high",
          title: `Project page ${p.path} returned HTTP ${p.status || "error"}`,
          detail: `slug=${p.slug}`,
          ...FIX.status,
        });
        continue;
      }
      if (p.hops > 0) {
        add({
          id: `project:${p.slug}:redirect`,
          category: "projects",
          severity: "medium",
          title: `Project page ${p.path} redirects (${p.hops} hop(s)) instead of direct 200`,
          ...FIX.redirect,
        });
      }
      if (p.words <= 20) {
        add({
          id: `project:${p.slug}:empty-body`,
          category: "projects",
          severity: "high",
          title: `Project page ${p.path} prerendered empty body (${p.words} words)`,
          ...FIX.thin,
        });
      }
      if (p.h1_count === 0) {
        add({
          id: `project:${p.slug}:h1-missing`,
          category: "projects",
          severity: "medium",
          title: `Project page ${p.path} has 0 H1 elements (expected "${p.expected_h1}")`,
          fix: "Render a single server-side <h1> matching the project title.",
          files: ["components/ProjectView.tsx", "ssr/entry-server.tsx"],
        });
      } else if (p.h1_count > 1) {
        add({
          id: `project:${p.slug}:h1-multiple`,
          category: "projects",
          severity: "low",
          title: `Project page ${p.path} has ${p.h1_count} H1 elements (expected 1)`,
          fix: "Deduplicate headings so only one <h1> renders on the page.",
          files: ["components/ProjectView.tsx", "ssr/entry-server.tsx"],
        });
      } else if (!p.h1_matches) {
        add({
          id: `project:${p.slug}:h1-mismatch`,
          category: "projects",
          severity: "low",
          title: `Project page ${p.path} H1 "${p.h1}" does not match expected "${p.expected_h1}"`,
          fix: "Align the page <h1> with constants.ts / route spec.",
          files: ["constants.ts", "components/ProjectView.tsx"],
        });
      }
      if (!p.canonical_ok) {
        add({
          id: `project:${p.slug}:canonical`,
          category: "projects",
          severity: "medium",
          title: `Project page ${p.path} canonical tag missing or mismatched`,
          ...FIX.canonical,
        });
      }
      if (!p.legacy_content_ok) {
        add({
          id: `project:${p.slug}:legacy-content`,
          category: "projects",
          severity: "medium",
          title: `Legacy project page ${p.path} is missing .legacy-content body`,
          files: ["components/LegacyProjectPage.tsx", "constants.ts"],
          fix: "Verify contentHtml renders inside LegacyProjectPage.",
        });
      }
      if (!p.chat_instruction_ok) {
        add({
          id: `project:${p.slug}:chat-instruction`,
          category: "projects",
          severity: "medium",
          title: `Shared-chat project ${p.slug} has empty systemInstruction in constants.ts`,
          files: ["constants.ts"],
          fix: "Restore non-empty systemInstruction so Chat mounts.",
        });
      }
      if (!p.media_ok) {
        const badMedia = p.media.filter((m) => !m.ok).map((m) => `${m.url} (${m.status})`).join(", ");
        add({
          id: `project:${p.slug}:media`,
          category: "projects",
          severity: "medium",
          title: `Project ${p.slug} cover/video media failed HEAD 200`,
          detail: badMedia,
          fix: "Restore the cover image or video asset URL in constants.ts / public/media/.",
          files: ["constants.ts"],
        });
      }
      if (!p.extras_ok) {
        const badExtras = p.extras.filter((e) => !e.ok).map((e) => `${e.path} (${e.status}${e.note ? `, ${e.note}` : ""})`).join(", ");
        const hasStatusErr = p.extras.some((e) => e.status !== 200);
        add({
          id: `project:${p.slug}:extras`,
          category: "projects",
          severity: hasStatusErr ? "high" : "medium",
          title: `Project ${p.slug} subroute/embed check failed`,
          detail: badExtras,
          fix: "Verify prerendered subroutes, canonical aliases, and embed noindex metadata.",
          files: ["scripts/prerender.mjs", "public/_redirects"],
        });
      }
      if (!p.redirects_ok) {
        const badRd = p.redirects.filter((r) => !r.ok).map((r) => `${r.from} -> ${r.status} ${r.location ?? "none"}`).join(", ");
        add({
          id: `project:${p.slug}:redirects`,
          category: "projects",
          severity: "medium",
          title: `Project ${p.slug} legacy 301 redirect check failed`,
          detail: badRd,
          fix: "Check public/_redirects rules for this project.",
          files: ["public/_redirects"],
        });
      }
    }
  }

  // ================================================================ STAGE 3: LIVE DEMOS
  const demosReport = {
    mode: args.noBillable ? "dry_run" : "live",
    demo_api: DEMO_API,
    tunnel_health: null,
    lock: null,
    include_expensive: Boolean(args.includeExpensive),
    spend_cap_usd: Number.isFinite(args.spendCap) ? args.spendCap : (args.includeExpensive ? 0.25 : 0.05),
    planned_est_cost_usd: 0,
    estimated_spend_usd: 0,
    probes: [],
    per_project: [],
  };

  async function checkQuota(scope, needed) {
    const r = await jsonRequest(`${DEMO_API}/api/rate-limit/usage?scope=${encodeURIComponent(scope)}`, { timeout: 10000 });
    if (r.status !== 200 || !r.json || typeof r.json.remaining !== "number") {
      return { ok: true, checked: false, status: r.status, remaining: null };
    }
    return {
      ok: r.json.remaining >= needed,
      checked: true,
      remaining: r.json.remaining,
      limit: r.json.limit,
      reset_iso: r.json.daily_reset_iso ?? null,
    };
  }

  function buildMultipartPhoto(fieldName, filePath, extraFields = {}) {
    const boundary = `----SiteWatchBoundary${randomBytes(8).toString("hex")}`;
    const fileBuf = readFileSync(filePath);
    const parts = [];
    for (const [k, v] of Object.entries(extraFields)) {
      parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
    }
    parts.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="smoke-portrait.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`
    ));
    parts.push(fileBuf);
    parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));
    return {
      body: Buffer.concat(parts),
      contentType: `multipart/form-data; boundary=${boundary}`,
    };
  }

  async function runDemoProbe(probe) {
    const t0 = Date.now();
    const jsonPost = (path, payload, timeout = 30000) => jsonRequest(`${DEMO_API}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      timeout,
    });

    if (probe.kind === "homer_play") {
      const steps = {};
      const r1 = await jsonPost("/api/homer/play", { version: "1", tab: "mcp", action: "list_tools", message: "List public tools", input: {} });
      steps.mcp_list = { status: r1.status, ok: r1.status === 200 && r1.json?.ok === true && r1.json?.mode === "live", mode: r1.json?.mode ?? null, tools: r1.json?.data?.tools?.length ?? 0 };
      if (r1.status === 429) return { status: "skipped_quota", ms: Date.now() - t0, detail: "homer_play hourly rate limit (429)", steps };

      const r2 = await jsonPost("/api/homer/play", { version: "1", tab: "mcp", action: "call_tool", message: "List open todos", input: { tool: "todo_list", arguments: { status: "open" } } });
      steps.mcp_call = { status: r2.status, ok: r2.status === 200 && r2.json?.ok === true && r2.json?.mode === "live" && r2.json?.receipt?.source === "live_bridge", mode: r2.json?.mode ?? null, source: r2.json?.receipt?.source ?? null, degraded: r2.json?.degraded?.reason ?? null };

      const r3 = await jsonPost("/api/homer/play", { version: "1", tab: "scheduler", action: "query", message: "What ran in the last 24h?", input: { max_jobs: 8, max_runs_per_job: 3 } });
      steps.scheduler_query = { status: r3.status, ok: r3.status === 200 && r3.json?.ok === true && r3.json?.mode === "live", mode: r3.json?.mode ?? null, degraded: r3.json?.degraded?.reason ?? null };

      const r4 = await jsonPost("/api/homer/memory-search", { query: "SQLite memory" });
      steps.memory_search = { status: r4.status, ok: r4.status === 200 && Array.isArray(r4.json?.results) && r4.json.results.length > 0 && r4.json?.vector_leg === "available", results: r4.json?.results?.length ?? 0, vector_leg: r4.json?.vector_leg ?? null };

      const allOk = Object.values(steps).every((s) => s.ok);
      const failedSteps = Object.entries(steps).filter(([, s]) => !s.ok).map(([k, s]) => `${k}(http=${s.status},mode=${s.mode ?? s.vector_leg ?? "err"}${s.degraded ? `,degraded=${s.degraded}` : ""})`);
      return { status: allOk ? "pass" : "fail", ms: Date.now() - t0, detail: allOk ? "all 4 homer live checks ok" : failedSteps.join("; "), steps };
    }

    if (probe.kind === "a2ui_sse") {
      const cat = await jsonRequest(`${DEMO_API}/api/dash/catalog`, { timeout: 15000 });
      if (cat.status !== 200) return { status: "fail", ms: Date.now() - t0, detail: `catalog HTTP ${cat.status}` };
      const cr = await jsonPost("/api/dash/create", { question: "Show NVDA revenue trend for 3M", ticker: "NVDA" }, 30000);
      if (cr.status === 401 || cr.status === 429) return { status: "skipped_quota", ms: Date.now() - t0, detail: `create quota HTTP ${cr.status}` };
      if (cr.status !== 200 || !cr.json?.dashboard_id) return { status: "fail", ms: Date.now() - t0, detail: `create HTTP ${cr.status}` };
      const dashId = cr.json.dashboard_id;

      let sawBegin = false, sawSurface = false, sawData = false, sawDone = false, sawError = false;
      const sse = await readSse(`${DEMO_API}/api/dash/${encodeURIComponent(dashId)}/stream`, {
        timeoutMs: 90000,
        onEvent: (ev) => {
          if (ev.beginRendering) sawBegin = true;
          if (ev.surfaceUpdate) sawSurface = true;
          if (ev.dataModelUpdate) sawData = true;
          if (ev.error === true) sawError = true;
          if (ev.done === true) { sawDone = true; return "stop"; }
          return undefined;
        },
      });
      // Best-effort cleanup (DELETE /api/dash/{id} does not consume chat quota).
      const del = await rawRequest(`${DEMO_API}/api/dash/${encodeURIComponent(dashId)}`, { method: "DELETE", timeout: 10000 });
      const ok = sse.status === 200 && sawBegin && sawSurface && sawData && sawDone && !sawError;
      return {
        status: ok ? "pass" : "fail",
        ms: Date.now() - t0,
        detail: ok
          ? `SSE complete (${sse.events.length} events, cleanup ${del.status})`
          : `status=${sse.status} begin=${sawBegin} surface=${sawSurface} data=${sawData} done=${sawDone} err=${sawError}${sse.error ? ` (${sse.error})` : ""}`,
      };
    }

    if (probe.kind === "fortune_sse") {
      const cr = await jsonPost("/api/fortune/create", {
        birth_iso: "1992-05-15T10:30:00",
        timezone: "America/Los_Angeles",
        focus: "luck_cycle:career:1y",
        gender: "unknown",
        birth_time_unknown: false,
      }, 30000);
      if (cr.status === 401 || cr.status === 429) return { status: "skipped_quota", ms: Date.now() - t0, detail: `create quota HTTP ${cr.status}` };
      if (cr.status !== 200 || !cr.json?.fortune_id) return { status: "fail", ms: Date.now() - t0, detail: `create HTTP ${cr.status}` };
      const { fortune_id: fid, run_id: rid } = cr.json;

      let narrativeComplete = false, metaComplete = false, sawDone = false, sawError = false;
      // A full Fortune run takes ~90-100 s end to end (measured 2026-12-06: 93 s), so allow 180 s.
      const sse = await readSse(`${DEMO_API}/api/fortune/${encodeURIComponent(fid)}/stream${rid ? `?run_id=${encodeURIComponent(rid)}` : ""}`, {
        timeoutMs: 180000,
        onEvent: (ev) => {
          const p = ev.payload ?? ev;
          if (p.dataModelUpdate?.path === "/data/narrative" && a2uiEntryValue(p.dataModelUpdate.contents, "isComplete") === true) {
            narrativeComplete = true;
          }
          if (p.dataModelUpdate?.path === "/data/meta" && a2uiEntryValue(p.dataModelUpdate.contents, "status") === "complete") {
            metaComplete = true;
          }
          if (p.error === true) sawError = true;
          if (p.done === true) { sawDone = true; return "stop"; }
          return undefined;
        },
      });
      const replay = await rawRequest(`${DEMO_API}/api/fortune/${encodeURIComponent(fid)}`, { timeout: 15000 });
      const ok = sse.status === 200 && narrativeComplete && metaComplete && sawDone && !sawError && replay.status === 200;
      return {
        status: ok ? "pass" : "fail",
        ms: Date.now() - t0,
        detail: ok
          ? `SSE complete (${sse.events.length} events) + replay 200`
          : `sse=${sse.status} narrative=${narrativeComplete} meta=${metaComplete} done=${sawDone} err=${sawError} replay=${replay.status}${sse.error ? ` (${sse.error})` : ""}`,
      };
    }

    if (probe.kind === "headshot_analyze") {
      const prompts = await jsonRequest(`${DEMO_API}/api/headshot-studio/prompts`, { timeout: 15000 });
      const promptsOk = prompts.status === 200 && prompts.json && Object.keys(prompts.json).length > 0;
      const credits = await rawRequest(`${DEMO_API}/api/headshot-studio/credits`, { timeout: 15000 });
      const authGateOk = credits.status === 401;
      const fixture = join(REPO, "scripts/fixtures/smoke-portrait.jpg");
      if (!existsSync(fixture)) return { status: "fail", ms: Date.now() - t0, detail: "missing scripts/fixtures/smoke-portrait.jpg" };
      const mp = buildMultipartPhoto("photo", fixture);
      const analyze = await jsonRequest(`${DEMO_API}/api/headshot-studio/analyze`, {
        method: "POST",
        headers: { "content-type": mp.contentType, "content-length": String(mp.body.length) },
        body: mp.body,
        timeout: 45000,
      });
      if (analyze.status === 429) return { status: "skipped_quota", ms: Date.now() - t0, detail: "headshot analyze hourly limit (429)" };
      const overall = analyze.json?.scores?.overall;
      const tips = analyze.json?.tips ?? analyze.json?.feedback;
      const analyzeOk = analyze.status === 200 && typeof overall === "number" && overall >= 1 && overall <= 10 && Array.isArray(tips) && tips.length > 0;
      const ok = promptsOk && authGateOk && analyzeOk;
      return {
        status: ok ? "pass" : "fail",
        ms: Date.now() - t0,
        detail: ok
          ? `prompts 200, credits 401, analyze score=${overall}/10 (${tips.length} tips)`
          : `prompts=${prompts.status} credits=${credits.status}(expect 401) analyze=${analyze.status} score=${overall ?? "none"}`,
      };
    }

    if (probe.kind === "conv_analytics_sse") {
      const h = await jsonRequest(`${DEMO_API}/api/conv-analytics/health`, { timeout: 15000 });
      if (h.status !== 200) return { status: "fail", ms: Date.now() - t0, detail: `health HTTP ${h.status}` };
      const sessionId = `site-watch-${Date.now()}`;
      let sawContentOrData = false, sawDone = false, sawError = false, contentText = "";
      const sse = await readSse(`${DEMO_API}/api/conv-analytics/stream`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: "List the semiconductor tickers in the database in one sentence.", session_id: sessionId }),
        timeoutMs: 90000,
        onEvent: (ev) => {
          if (ev.type === "content" || ev.type === "data") {
            sawContentOrData = true;
            if (typeof ev.content === "string") contentText += ev.content;
            else if (typeof ev.text === "string") contentText += ev.text;
          }
          if (ev.type === "error") sawError = true;
          if (ev.type === "done") { sawDone = true; return "stop"; }
          return undefined;
        },
      });
      if (sse.status === 401 || sse.status === 429) return { status: "skipped_quota", ms: Date.now() - t0, detail: `conv-analytics quota HTTP ${sse.status}` };
      // Deliberately skip DELETE /sessions/{id} because it consumes a 2nd rate-limit unit.
      const leak = detectChatInstructionLeak(contentText, getPolicy());
      const ok = sse.status === 200 && sawContentOrData && sawDone && !sawError && !leak;
      return {
        status: ok ? "pass" : "fail",
        ms: Date.now() - t0,
        ...(leak ? { leak } : {}),
        detail: leak
          ? `system-instruction leak matched "${leak.matched}" (${leak.rule_id}): ${leak.excerpt}`
          : ok
            ? `SSE complete (${sse.events.length} events)`
            : `status=${sse.status} contentOrData=${sawContentOrData} done=${sawDone} err=${sawError}${sse.error ? ` (${sse.error})` : ""}`,
      };
    }

    if (probe.kind === "gemini_chat_primary") {
      const cr = await jsonPost("/api/gemini/chat/create", {
        system_instruction: "You are a concise portfolio test assistant for LLM Invoice Processor.",
      }, 20000);
      if (cr.status !== 200 || !cr.json?.session_id) return { status: "fail", ms: Date.now() - t0, detail: `create HTTP ${cr.status}` };
      const sid = cr.json.session_id;
      let responseText = "", sawDone = false, sawError = false;
      const sse = await readSse(
        `${DEMO_API}/api/gemini/chat/stream?session_id=${encodeURIComponent(sid)}&message=${encodeURIComponent("Summarize your role in one sentence.")}`,
        {
          timeoutMs: 45000,
          onEvent: (ev) => {
            if (ev.type === "response" && typeof ev.text === "string") responseText += ev.text;
            if (ev.type === "error") sawError = true;
            if (ev.type === "done") { sawDone = true; return "stop"; }
            return undefined;
          },
        }
      );
      const del = await rawRequest(`${DEMO_API}/api/gemini/chat/${encodeURIComponent(sid)}`, { method: "DELETE", timeout: 10000 });
      const leak = detectChatInstructionLeak(responseText, getPolicy());
      const ok = sse.status === 200 && responseText.trim().length > 0 && sawDone && !sawError && del.status === 200 && !leak;
      return {
        status: ok ? "pass" : "fail",
        ms: Date.now() - t0,
        ...(leak ? { leak } : {}),
        detail: leak
          ? `system-instruction leak matched "${leak.matched}" (${leak.rule_id}): ${leak.excerpt}`
          : ok
            ? `SSE complete (${responseText.trim().length} chars, cleanup 200)`
            : `status=${sse.status} chars=${responseText.trim().length} done=${sawDone} err=${sawError} del=${del.status}${sse.error ? ` (${sse.error})` : ""}`,
      };
    }

    if (probe.kind === "intake_booking") {
      const dateStr = tomorrowPacificIso();
      const slots = await jsonRequest(`${DEMO_API}/api/booking/slots?date=${encodeURIComponent(dateStr)}&session_type=30`, { timeout: 20000 });
      const slotsOk = slots.status === 200 && slots.json && typeof slots.json === "object";
      const intake = await jsonPost("/api/intake/message", {
        path: "business",
        message: "We want to deploy an internal analytics agent for our 15-person finance team.",
      }, 45000);
      if (intake.status === 429) return { status: "skipped_quota", ms: Date.now() - t0, detail: "intake rate limit (429)" };
      const leak = detectChatInstructionLeak(intake.json?.reply, getPolicy());
      const intakeOk = intake.status === 200
        && typeof intake.json?.reply === "string" && intake.json.reply.trim().length > 0
        && typeof intake.json?.session === "string" && intake.json.session.length > 0
        && Array.isArray(intake.json?.ui);
      // Never call /api/intake/brief -> 0 DB rows created.
      const ok = slotsOk && intakeOk && !leak;
      return {
        status: ok ? "pass" : "fail",
        ms: Date.now() - t0,
        ...(leak ? { leak } : {}),
        detail: leak
          ? `system-instruction leak matched "${leak.matched}" (${leak.rule_id}): ${leak.excerpt}`
          : ok
            ? `slots(${dateStr}) 200, intake 200 (${intake.json.reply.trim().length} chars, ui=${intake.json.ui.length})`
            : `slots=${slots.status} intake=${intake.status} reply=${Boolean(intake.json?.reply)} session=${Boolean(intake.json?.session)}`,
      };
    }

    if (probe.kind === "tts_expensive") {
      const r = await rawRequest(`${DEMO_API}/api/tts`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "audio/mpeg" },
        body: JSON.stringify({ text: "Stay hard." }),
        timeout: 30000,
      });
      const ctype = String(r.headers["content-type"] ?? "");
      const ok = r.status === 200 && /audio\/mpeg/i.test(ctype) && r.body.length > 1024;
      return {
        status: ok ? "pass" : "fail",
        ms: Date.now() - t0,
        detail: ok ? `audio/mpeg ${r.body.length} bytes` : `status=${r.status} ctype=${ctype} bytes=${r.body.length}`,
      };
    }

    if (probe.kind === "headshot_generate_expensive") {
      const jwt = process.env.HEADSHOT_TEST_JWT;
      if (!jwt) return { status: "skipped_no_auth", ms: Date.now() - t0, detail: "HEADSHOT_TEST_JWT not set" };
      const fixture = join(REPO, "scripts/fixtures/smoke-portrait.jpg");
      if (!existsSync(fixture)) return { status: "fail", ms: Date.now() - t0, detail: "missing smoke-portrait.jpg" };
      const mp = buildMultipartPhoto("photo", fixture, { prompt: "Executive studio portrait", prompt_mode: "fixed" });
      const gen = await jsonRequest(`${DEMO_API}/api/headshot-studio/generate`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${jwt}`,
          "content-type": mp.contentType,
          "content-length": String(mp.body.length),
        },
        body: mp.body,
        timeout: 90000,
      });
      const ok = gen.status === 200 && Array.isArray(gen.json?.variations) && gen.json.variations.length > 0;
      return {
        status: ok ? "pass" : "fail",
        ms: Date.now() - t0,
        detail: ok ? `generated ${gen.json.variations.length} variation(s)` : `status=${gen.status}`,
      };
    }

    return { status: "fail", ms: Date.now() - t0, detail: `unknown probe kind ${probe.kind}` };
  }

  async function checkDemos() {
    const items = ensureCatalog();
    const plan = buildDemoPlan(items, { includeExpensive: args.includeExpensive, spendCapUsd: args.spendCap });
    demosReport.spend_cap_usd = plan.spend_cap_usd;
    demosReport.planned_est_cost_usd = plan.planned_est_cost_usd;

    const finalizeCoverage = () => {
      const probeBySlug = new Map();
      for (const p of demosReport.probes) {
        for (const s of p.covers_slugs ?? [p.slug]) {
          // Prefer primary non-expensive probe as the slug's headline demo status.
          if (!probeBySlug.has(s) || !p.expensive) probeBySlug.set(s, p);
        }
      }
      demosReport.per_project = items.map((proj) => {
        const matched = probeBySlug.get(proj.slug);
        if (matched) {
          return {
            slug: proj.slug,
            path: proj.path,
            kind: proj.kind,
            coverage: matched.slug === proj.slug ? "direct" : `shared:${matched.slug}`,
            probe_id: matched.id,
            status: matched.status,
          };
        }
        return {
          slug: proj.slug,
          path: proj.path,
          kind: proj.kind,
          coverage: proj.kind === "iframe" ? "static_iframe" : proj.kind === "static_legacy" ? "static_legacy" : "static_page_only",
          probe_id: null,
          status: "n/a_static",
        };
      });
    };

    if (args.noBillable) {
      demosReport.mode = "dry_run";
      demosReport.probes = plan.probes.map((p) => ({
        ...p,
        status: p.gated ? "gated_expensive" : "planned_dry_run",
        ms: 0,
        detail: p.gated ? "Requires --include-expensive" : "Dry-run plan (--no-billable); not executed",
      }));
      finalizeCoverage();
      return;
    }

    // Acquire single-flight lock before any billable requests.
    const lock = acquireSingleFlightLock(LOCK_DIR);
    demosReport.lock = lock;
    if (!lock.acquired) {
      add({
        id: "demos:lock-held",
        category: "demos",
        severity: "low",
        title: `Skipped live demos: single-flight lock held (${LOCK_DIR})`,
        detail: lock.reason,
        fix: "Wait for the in-progress sweep to finish or remove the stale lock directory.",
        files: [],
      });
      demosReport.probes = plan.probes.map((p) => ({ ...p, status: "skipped_locked", ms: 0, detail: lock.reason }));
      finalizeCoverage();
      return;
    }

    try {
      // Pre-check tunnel /health once to avoid 7 noisy failures if the SSH tunnel is down.
      const health = await jsonRequest(`${DEMO_API}/health`, { timeout: 8000 });
      demosReport.tunnel_health = { status: health.status, ok: health.status === 200, ms: health.ms, error: health.error ?? null };
      if (health.status !== 200) {
        add({
          id: "demos:tunnel-unreachable",
          category: "demos",
          severity: "high",
          title: `Demo API tunnel unreachable at ${DEMO_API}/health (HTTP ${health.status || "error"})`,
          detail: health.error ?? "Check portfolio-omarchy-tunnel.sh launchd service on Mac mini.",
          fix: "Verify the SSH tunnel to Omarchy (127.0.0.1:18100 -> 127.0.0.1:8100) and backend container.",
          files: ["scripts/site-watch.mjs"],
        });
        demosReport.probes = plan.probes.map((p) => ({
          ...p,
          status: p.gated ? "gated_expensive" : "skipped_tunnel_down",
          ms: 0,
          detail: `tunnel /health returned ${health.status || "error"}`,
        }));
        finalizeCoverage();
        return;
      }

      let spentUsd = 0;
      let spendCapHit = false;

      for (const probe of plan.probes) {
        if (probe.gated) {
          demosReport.probes.push({ ...probe, status: "gated_expensive", ms: 0, detail: "Requires --include-expensive" });
          continue;
        }
        if (spendCapHit || spentUsd + probe.est_cost_usd > plan.spend_cap_usd) {
          if (!spendCapHit) {
            spendCapHit = true;
            add({
              id: "demos:spend-cap-reached",
              category: "demos",
              severity: "medium",
              title: `Live demo spend cap ($${plan.spend_cap_usd.toFixed(2)}) reached at ${probe.id}`,
              detail: `spent=$${spentUsd.toFixed(4)}, next=$${probe.est_cost_usd.toFixed(4)}`,
              fix: "Review per-probe cost estimates or raise --spend-cap intentionally.",
              files: ["scripts/site-watch.mjs"],
            });
          }
          demosReport.probes.push({ ...probe, status: "skipped_spend_cap", ms: 0, detail: `cap $${plan.spend_cap_usd.toFixed(2)} reached` });
          continue;
        }
        if (probe.quota_scope && probe.quota_needed > 0) {
          const q = await checkQuota(probe.quota_scope, probe.quota_needed);
          if (q.checked && !q.ok) {
            demosReport.probes.push({
              ...probe,
              status: "skipped_quota",
              ms: 0,
              detail: `scope=${probe.quota_scope} remaining=${q.remaining}/${q.limit} < ${probe.quota_needed}${q.reset_iso ? ` (resets ${q.reset_iso})` : ""}`,
            });
            continue;
          }
        }

        // Count estimated spend BEFORE dispatching so even a timed-out metered call counts toward the cap (no retries!).
        if (probe.billable) {
          if (probe.kind !== "headshot_generate_expensive" || process.env.HEADSHOT_TEST_JWT) {
            spentUsd = Number((spentUsd + probe.est_cost_usd).toFixed(5));
          }
        }
        const res = await runDemoProbe(probe);
        demosReport.probes.push({ ...probe, ...res });

        if (res.leak) {
          add(buildChatLeakFinding(probe.id, res.leak));
        } else if (res.status === "fail") {
          add({
            id: `demo:${probe.id}:failed`,
            category: "demos",
            severity: "high",
            title: `Live demo ${probe.id} failed functional check`,
            detail: res.detail,
            fix: `Inspect ${probe.endpoints[0]} on Omarchy backend container and backend logs.`,
            files: ["backend/main.py"],
          });
        }
      }
      demosReport.estimated_spend_usd = spentUsd;
      finalizeCoverage();
    } finally {
      releaseSingleFlightLock(LOCK_DIR);
    }
  }

  // ================================================================ STAGE 4: SITEMAP + PAGES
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

  // ================================================================ STAGE 5: LINKS
  const linkReport = { checked: 0, broken: [], redirecting: 0, llms: { status: null, links: 0, broken: [], redirecting: 0 }, llms_full: null };
  async function checkLinks() {
    const sources = new Map();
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

  // ================================================================ STAGE 6: ROBOTS
  const AI_AGENTS = [
    { token: "GPTBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot", expectAllowed: true, severity: "medium" },
    { token: "OAI-SearchBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.3; +https://openai.com/searchbot", expectAllowed: true, severity: "high" },
    { token: "ClaudeBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ClaudeBot/1.0; +claudebot@anthropic.com)", expectAllowed: true, severity: "medium" },
    { token: "PerplexityBot", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)", expectAllowed: true, severity: "high" },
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
      if (r.path === "") continue;
      const pattern = "^" + r.path.replace(/[.+?^${}()|[\]\\]/g, (c) => (c === "$" ? "$" : `\\${c}`)).replace(/\*/g, ".*");
      const re = new RegExp(pattern);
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

  // ================================================================ STAGE 7: SOFT 404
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

  // ================================================================ STAGE 8 & 9: WEIGHT + PSI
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

  // ================================================================ STAGE 10: PUBLIC API
  const ZERO_UUID = "00000000-0000-4000-8000-000000000000";
  const API_CHECKS = [
    { path: "/health", expect: [200], severity: "critical" },
    { path: "/project-showcase", expect: [200], severity: "medium" },
    { path: "/api/analytics/canonical", expect: [200], severity: "low" },
    { path: "/api/ai-facts.json", expect: [200], severity: "medium" },
    { path: "/api/conv-analytics/health", expect: [200], severity: "medium" },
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

  // ================================================================ PRODUCTION LOGS
  let prodReport = null;
  function ingestProdLogs() {
    if (!args.prodLogs) return;
    try { prodReport = JSON.parse(readFileSync(args.prodLogs, "utf8")); } catch (e) { fail("prod-logs", e); return; }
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

  // ================================================================ DIFF
  function diffAgainst(previousPath, executedCategories) {
    if (!previousPath || !existsSync(previousPath)) return { baseline: true, previous: null, new: [], regressions: [], resolved: [], unchanged: findings.length };
    let prev;
    try { prev = JSON.parse(readFileSync(previousPath, "utf8")); } catch (e) { fail("previous", e); return { baseline: true, previous: null, new: [], regressions: [], resolved: [], unchanged: findings.length }; }
    const prevScoped = executedCategories
      ? (prev.findings ?? []).filter((f) => executedCategories.has(f.category))
      : (prev.findings ?? []);
    const prevMap = new Map(prevScoped.map((f) => [f.id, f]));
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
    const resolved = prevScoped.filter((f) => !curMap.has(f.id)).map((f) => brief(f, "resolved"));
    return {
      baseline: false,
      previous: { path: previousPath, generated_at: prev.generated_at ?? null },
      new: neu,
      regressions: prioritizeRegressions(regressions),
      resolved,
      unchanged: findings.length - neu.length,
    };
  }

  // ================================================================ EXECUTE STAGES
  const STAGES = [
    ["models", checkModels],
    ["projects", checkProjects],
    ["demos", checkDemos],
    ["pages", checkPages],
    ["links", checkLinks],
    ["robots", checkRobots],
    ["soft404", checkSoft404],
    ["weight", checkWeight],
    ["psi", checkPsi],
    ["api", checkApi],
  ];
  const startedAt = new Date();
  const stageMs = {};
  const executedStages = [];
  for (const [name, fn] of STAGES) {
    if (!shouldRun(name)) { stageMs[name] = "skipped"; continue; }
    executedStages.push(name);
    const t = Date.now();
    try { await fn(); } catch (e) { fail(name, e); }
    stageMs[name] = Date.now() - t;
  }
  ingestProdLogs();

  findings.sort((a, b) =>
    SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]
    || (CATEGORY_PRIORITY[a.category] ?? 99) - (CATEGORY_PRIORITY[b.category] ?? 99)
    || a.id.localeCompare(b.id)
  );

  const isPartialStageRun = Boolean(args.only || args.skip.size);
  const executedCategories = isPartialStageRun
    ? new Set([...executedStages.flatMap((s) => STAGE_CATEGORIES[s] ?? []), ...(prodReport ? ["production"] : [])])
    : null;
  const diff = diffAgainst(args.previous, executedCategories);
  const bySeverity = Object.fromEntries(Object.keys(SEVERITY_RANK).map((s) => [s, findings.filter((f) => f.severity === s).length]));
  const home = weightReport.pages.find((p) => p.path === "/");

  const modelsHigh = findings.filter((f) => f.category === "models" && (f.severity === "high" || f.severity === "critical")).length;
  const modelsFlagged = new Set(
    findings.filter((f) => f.category === "models" && f.severity !== "info" && f.id.startsWith("model:")).map((f) => f.id.split(":")[1])
  ).size;
  const runnableDemoProbes = demosReport.probes.filter((p) => !p.gated && p.status !== "gated_expensive");
  const passedDemoProbes = runnableDemoProbes.filter((p) => p.status === "pass").length;
  const failedDemoProbes = runnableDemoProbes.filter((p) => p.status === "fail").length;
  const skippedQuotaDemos = runnableDemoProbes.filter((p) => p.status === "skipped_quota").length;

  const demosOkKpi = !executedStages.includes("demos")
    ? null
    : demosReport.mode === "dry_run"
      ? `dry-run (${runnableDemoProbes.length} planned)`
      : `${passedDemoProbes}/${runnableDemoProbes.length}`;

  const kpis = {
    // Priority #1: Model Freshness
    models_total: modelReport.models.length,
    models_flagged: modelsFlagged,
    models_high: modelsHigh,
    models_actionable_updates: modelUpdates.count_actionable_prod,
    models_copy_drift: modelReport.copy_drift.length,
    models_status: executedStages.includes("models")
      ? computeModelsStatus({
          total: modelReport.models.length,
          high: modelsHigh,
          actionableUpdates: modelUpdates.count_actionable_prod,
          flagged: modelsFlagged,
        })
      : "skipped",
    // Priority #2: Project & Live-Demo Health
    projects_ok: executedStages.includes("projects") ? `${projectsReport.healthy_count}/${projectsReport.checked_count}` : null,
    projects_200: executedStages.includes("projects") ? `${projectsReport.pages_200_count}/${projectsReport.checked_count}` : null,
    demos_ok: demosOkKpi,
    demos_failed: executedStages.includes("demos") ? failedDemoProbes : null,
    demos_skipped_quota: executedStages.includes("demos") ? skippedQuotaDemos : null,
    demos_est_spend_usd: executedStages.includes("demos") ? demosReport.estimated_spend_usd : null,
    // SEO / Perf / Prod (retained for full backwards compatibility)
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
    api_ok: executedStages.includes("api") ? `${apiReport.endpoints.filter((e) => e.ok).length}/${apiReport.endpoints.length}` : null,
    median_words: (() => { const w = pages.map((p) => p.row.words).sort((a, b) => a - b); return w.length ? w[Math.floor(w.length / 2)] : null; })(),
    prod_error_lines: prodReport?.counts?.error_lines ?? null,
    bookings_since_last_run: prodReport?.db?.bookings_since ?? null,
    intake_briefs_since_last_run: prodReport?.db?.intake_since ?? null,
    findings_total: findings.length,
    findings_by_severity: bySeverity,
  };

  const output = {
    schema_version: 2,
    script_version: SCRIPT_VERSION,
    generated_at: new Date().toISOString(),
    started_at: startedAt.toISOString(),
    base: BASE,
    api: API,
    demo_api: DEMO_API,
    repo_commit: (() => { try { return execFileSync("git", ["-C", REPO, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim(); } catch { return null; } })(),
    executed_stages: executedStages,
    stage_ms: stageMs,
    errors,
    kpis,
    model_updates: modelUpdates,
    diff_summary: diff.baseline
      ? "baseline (no previous findings.json)"
      : (diff.new.length || diff.resolved.length || diff.regressions.length)
        ? `${diff.new.length} new, ${diff.regressions.length} regressions, ${diff.resolved.length} resolved`
        : "no change",
    previous: diff.previous,
    regressions: diff.regressions,
    new: diff.new,
    resolved: diff.resolved,
    findings,
    checks: {
      models: modelReport,
      projects: projectsReport,
      demos: demosReport,
      pages: pages.map((p) => p.row),
      links: linkReport,
      robots: robotsReport,
      soft404: soft404Report,
      weight: weightReport,
      api: apiReport,
      production: prodReport,
    },
  };

  mkdirSync(args.out, { recursive: true });
  const outPath = join(args.out, "findings.json");
  writeFileSync(outPath, JSON.stringify(output, null, 2) + "\n");
  return { output, outPath };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.out) {
    console.log(
      "usage: node scripts/site-watch.mjs --out DIR [--previous FILE] [--prod-logs FILE] " +
      "[--runtime-models FILE] [--provider-health FILE] [--policy FILE] " +
      "[--base URL] [--api URL] [--demo-api URL] [--repo PATH] [--env-file PATH] " +
      `[--only ${STAGE_NAMES.join(",")}] [--skip ...] [--no-billable] [--include-expensive] [--spend-cap NUM]`
    );
    process.exit(args.help ? 0 : 2);
  }
  const { output, outPath } = await runSweep(args);
  console.log(JSON.stringify({
    status: output.errors.length ? "partial" : "ok",
    stages: output.executed_stages,
    models_status: output.kpis.models_status,
    model_updates_actionable: output.model_updates.count_actionable_prod,
    projects_ok: output.kpis.projects_ok,
    demos_ok: output.kpis.demos_ok,
    findings: output.findings.length,
    by_severity: output.kpis.findings_by_severity,
    diff: output.diff_summary,
    regressions: output.regressions.length,
    errors: output.errors.map((e) => e.stage),
    out: outPath,
  }));
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((e) => {
    console.error(e?.message ?? e);
    process.exit(1);
  });
}
