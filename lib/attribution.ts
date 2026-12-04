// lib/attribution.ts
// First-touch attribution for the booking funnel (Phase 3.2).
//
// On the first page view of a browser session we record document.referrer,
// the UTM parameters and the landing path in sessionStorage. Later page views
// in the same session never overwrite it, so a visitor who lands on a blog
// post from LinkedIn and books on /consult three clicks later is still
// attributed to LinkedIn. The intake brief and booking POST bodies spread
// getAttribution() into their JSON; the backend accepts these as optional
// fields (unknown fields are ignored by the current Pydantic models).
//
// DEBT: sessionStorage is per tab and per session, so a visitor who returns
// days later (or opens /consult in a new tab) is recorded as direct. Upgrade to
// a first-party cookie or localStorage with an expiry if attribution reports
// show a large "direct" share on bookings.

export interface Attribution {
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  landing_path: string | null;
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

const clip = (v: string | null | undefined, max = MAX_URL_LEN): string | null => {
  const t = (v ?? '').trim();
  return t ? t.slice(0, max) : null;
};

const storage = (): Storage | null => {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null; // Safari private mode / disabled storage
  }
};

/** Build the attribution record from the current location + referrer. */
export const readAttributionFromLocation = (loc: Pick<Location, 'pathname' | 'search'>, referrer: string): Attribution => {
  const params = new URLSearchParams(loc.search);
  // Same-site referrers (in-app navigation that reloads) are not a source.
  let ref = clip(referrer);
  if (ref) {
    try {
      const host = new URL(ref).hostname.replace(/^www\./, '');
      if (host === 'yanqing.app') ref = null;
    } catch {
      /* keep the raw value */
    }
  }
  const out: Attribution = { ...EMPTY, referrer: ref, landing_path: clip(`${loc.pathname}${loc.search}`) };
  for (const key of UTM_KEYS) out[key] = clip(params.get(key), MAX_UTM_LEN);
  return out;
};

/** Record first-touch attribution once per session. Safe to call on every mount. */
export const captureAttribution = (): void => {
  const store = storage();
  if (!store || typeof document === 'undefined') return;
  try {
    if (store.getItem(STORAGE_KEY)) return;
    store.setItem(STORAGE_KEY, JSON.stringify(readAttributionFromLocation(window.location, document.referrer)));
  } catch {
    /* quota / disabled storage: attribution is best-effort */
  }
};

/** Attribution fields to spread into intake/booking POST bodies. */
export const getAttribution = (): Attribution => {
  const store = storage();
  if (!store) return { ...EMPTY };
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as Partial<Attribution>;
    const out = { ...EMPTY };
    (Object.keys(EMPTY) as Array<keyof Attribution>).forEach((k) => {
      const max = k.startsWith('utm_') ? MAX_UTM_LEN : MAX_URL_LEN;
      out[k] = typeof parsed[k] === 'string' ? clip(parsed[k] as string, max) : null;
    });
    return out;
  } catch {
    return { ...EMPTY };
  }
};
