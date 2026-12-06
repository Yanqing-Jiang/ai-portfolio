// lib/attribution.ts
// First-touch attribution for the booking funnel (Phase 3.2 + GEO pass).
//
// On the first page view we record document.referrer, UTM parameters (with AI
// answer-engine referrer bucketing when explicit UTMs are absent), and the
// landing path in localStorage with a 30-day TTL (falling back to
// sessionStorage if localStorage is unavailable). Later page views within the
// 30-day window never overwrite first-touch attribution, so a visitor who lands
// from ChatGPT, Perplexity, Claude, or LinkedIn and books on /consult days
// later stays attributed to their first touch. The intake brief and booking
// POST bodies spread getAttribution() into their JSON; the backend accepts the
// 7 ATTRIBUTION_COLUMNS as optional fields (backend/attribution.py).

export interface Attribution {
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  landing_path: string | null;
}

export type AiReferrerBucket =
  | 'chatgpt'
  | 'perplexity'
  | 'claude'
  | 'gemini'
  | 'copilot'
  | 'bing-chat';

export const AI_REFERRER_MEDIUM = 'ai_referral';
export const ATTRIBUTION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

interface StoredAttribution extends Attribution {
  captured_at: number;
}

const STORAGE_KEY = 'yq_attribution_v1';
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;
// Conservative caps so a long referrer or campaign tag can never push a
// booking body past a backend Field(max_length=...) and 422 the booking.
// The backend should accept at least these lengths (or truncate, not reject).
const MAX_URL_LEN = 500; // referrer, landing_path
const MAX_UTM_LEN = 200; // utm_*

const EMPTY: Attribution = {
  referrer: null,
  utm_source: null,
  utm_medium: null,
  utm_campaign: null,
  utm_term: null,
  utm_content: null,
  landing_path: null,
};

// Host-based AI answer-engine buckets. bing.com/chat is path-checked separately
// so ordinary bing.com/search organic traffic is never misclassified.
const AI_HOST_BUCKETS: ReadonlyArray<{ host: string; bucket: AiReferrerBucket }> = [
  { host: 'chatgpt.com', bucket: 'chatgpt' },
  { host: 'chat.openai.com', bucket: 'chatgpt' },
  { host: 'perplexity.ai', bucket: 'perplexity' },
  { host: 'claude.ai', bucket: 'claude' },
  { host: 'gemini.google.com', bucket: 'gemini' },
  { host: 'copilot.microsoft.com', bucket: 'copilot' },
];

const matchesHost = (hostname: string, target: string): boolean =>
  hostname === target || hostname.endsWith(`.${target}`);

/** Map an external referrer URL to a normalized AI-referrer bucket, or null. */
export const classifyAiReferrer = (referrer: string | null | undefined): AiReferrerBucket | null => {
  const raw = (referrer ?? '').trim();
  if (!raw) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const pathname = parsed.pathname.toLowerCase();

  for (const entry of AI_HOST_BUCKETS) {
    if (matchesHost(hostname, entry.host)) return entry.bucket;
  }
  if (matchesHost(hostname, 'bing.com') && (pathname === '/chat' || pathname.startsWith('/chat/'))) {
    return 'bing-chat';
  }
  return null;
};

/** Also recognize AI-platform utm_source tags (e.g. ?utm_source=chatgpt.com) when Referer is stripped. */
const classifyAiUtmSource = (utmSource: string | null | undefined): AiReferrerBucket | null => {
  const normalized = (utmSource ?? '').trim().toLowerCase().replace(/^www\./, '');
  if (!normalized) return null;
  for (const entry of AI_HOST_BUCKETS) {
    if (normalized === entry.host || normalized === entry.bucket) return entry.bucket;
  }
  if (normalized === 'bing.com/chat' || normalized === 'bing-chat') return 'bing-chat';
  return null;
};

const clip = (v: string | null | undefined, max = MAX_URL_LEN): string | null => {
  const t = (v ?? '').trim();
  return t ? t.slice(0, max) : null;
};

const getStores = (): Storage[] => {
  if (typeof window === 'undefined') return [];
  const stores: Storage[] = [];
  for (const kind of ['localStorage', 'sessionStorage'] as const) {
    try {
      const s = window[kind];
      if (s && typeof s.getItem === 'function' && typeof s.setItem === 'function') {
        stores.push(s);
      }
    } catch {
      /* Safari private mode / disabled storage */
    }
  }
  return stores;
};

const extractAttribution = (parsed: Partial<Attribution>): Attribution => {
  const out = { ...EMPTY };
  (Object.keys(EMPTY) as Array<keyof Attribution>).forEach((k) => {
    const max = k.startsWith('utm_') ? MAX_UTM_LEN : MAX_URL_LEN;
    out[k] = typeof parsed[k] === 'string' ? clip(parsed[k] as string, max) : null;
  });
  return out;
};

const isExpired = (capturedAt: unknown, now: number): boolean =>
  typeof capturedAt !== 'number' || !Number.isFinite(capturedAt) || now - capturedAt >= ATTRIBUTION_TTL_MS;

/** Build the attribution record from the current location + referrer. */
export const readAttributionFromLocation = (loc: Pick<Location, 'pathname' | 'search'>, referrer: string): Attribution => {
  const params = new URLSearchParams(loc.search);
  // Same-site referrers (in-app navigation that reloads) are not a source.
  let ref = clip(referrer);
  if (ref) {
    try {
      const host = new URL(ref).hostname.toLowerCase().replace(/^www\./, '');
      if (host === 'yanqing.app') ref = null;
    } catch {
      /* keep the raw value */
    }
  }
  const out: Attribution = { ...EMPTY, referrer: ref, landing_path: clip(`${loc.pathname}${loc.search}`) };
  for (const key of UTM_KEYS) out[key] = clip(params.get(key), MAX_UTM_LEN);

  // Normalize AI answer-engine referrers into clean first-touch source/medium
  // buckets without overwriting explicit UTM query parameters.
  const aiBucket = classifyAiReferrer(ref) ?? classifyAiUtmSource(out.utm_source);
  if (aiBucket) {
    if (!out.utm_source) out.utm_source = aiBucket;
    if (!out.utm_medium) out.utm_medium = AI_REFERRER_MEDIUM;
  }

  return out;
};

/** Record first-touch attribution once per 30-day window. Safe to call on every mount. */
export const captureAttribution = (now = Date.now()): void => {
  if (typeof document === 'undefined') return;
  const stores = getStores();
  if (stores.length === 0) return;

  for (const store of stores) {
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<StoredAttribution>;
      if (!isExpired(parsed.captured_at, now)) {
        return; // valid first-touch attribution already stored
      }
    } catch {
      /* corrupted or unreadable entry — overwrite below */
    }
  }

  const record: StoredAttribution = {
    ...readAttributionFromLocation(window.location, document.referrer),
    captured_at: now,
  };
  const serialized = JSON.stringify(record);

  for (const store of stores) {
    try {
      store.setItem(STORAGE_KEY, serialized);
      return; // persisted to highest-durability available store (localStorage first)
    } catch {
      /* quota / disabled storage: fall through to sessionStorage */
    }
  }
};

/** Attribution fields to spread into intake/booking POST bodies. */
export const getAttribution = (now = Date.now()): Attribution => {
  const stores = getStores();
  for (const store of stores) {
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<StoredAttribution>;
      if (isExpired(parsed.captured_at, now)) {
        try {
          store.removeItem(STORAGE_KEY);
        } catch {
          /* ignore cleanup errors */
        }
        continue;
      }
      return extractAttribution(parsed);
    } catch {
      continue;
    }
  }
  return { ...EMPTY };
};
