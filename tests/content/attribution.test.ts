import { beforeEach, describe, expect, it } from 'vitest';
import {
  AI_REFERRER_MEDIUM,
  ATTRIBUTION_TTL_MS,
  captureAttribution,
  classifyAiReferrer,
  getAttribution,
  readAttributionFromLocation,
} from '@/lib/attribution';

const makeMemoryStorage = (): Storage => {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
  };
};

describe('first-touch attribution', () => {
  beforeEach(() => {
    if (!window.localStorage || typeof window.localStorage.clear !== 'function') {
      Object.defineProperty(window, 'localStorage', {
        value: makeMemoryStorage(),
        configurable: true,
        writable: true,
      });
    }
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('parses UTM params, referrer and landing path', () => {
    const a = readAttributionFromLocation(
      { pathname: '/blog/x', search: '?utm_source=linkedin&utm_medium=social&utm_campaign=homer&utm_term=t&utm_content=c' },
      'https://www.linkedin.com/feed/'
    );
    expect(a).toEqual({
      referrer: 'https://www.linkedin.com/feed/',
      utm_source: 'linkedin',
      utm_medium: 'social',
      utm_campaign: 'homer',
      utm_term: 't',
      utm_content: 'c',
      landing_path: '/blog/x?utm_source=linkedin&utm_medium=social&utm_campaign=homer&utm_term=t&utm_content=c',
    });
  });

  it('drops same-site referrers and empty params', () => {
    const a = readAttributionFromLocation({ pathname: '/consult', search: '?utm_source=' }, 'https://yanqing.app/blog');
    expect(a.referrer).toBeNull();
    expect(a.utm_source).toBeNull();
    expect(a.landing_path).toBe('/consult?utm_source=');
  });

  it('clips long values so booking bodies stay within backend limits', () => {
    const long = 'x'.repeat(5000);
    const a = readAttributionFromLocation({ pathname: '/', search: `?utm_campaign=${long}` }, `https://ref.example/${long}`);
    expect(a.utm_campaign?.length).toBe(200);
    expect(a.referrer?.length).toBe(500);
  });

  it('classifies all supported AI answer-engine referrers and ignores non-AI search', () => {
    expect(classifyAiReferrer('https://chatgpt.com/')).toBe('chatgpt');
    expect(classifyAiReferrer('https://chat.openai.com/c/123')).toBe('chatgpt');
    expect(classifyAiReferrer('https://www.perplexity.ai/search/abc')).toBe('perplexity');
    expect(classifyAiReferrer('https://claude.ai/chat/xyz')).toBe('claude');
    expect(classifyAiReferrer('https://gemini.google.com/app/123')).toBe('gemini');
    expect(classifyAiReferrer('https://copilot.microsoft.com/chats/1')).toBe('copilot');
    expect(classifyAiReferrer('https://www.bing.com/chat?q=yanqing')).toBe('bing-chat');
    expect(classifyAiReferrer('https://bing.com/chat/session')).toBe('bing-chat');
    // Organic search & social are not AI buckets
    expect(classifyAiReferrer('https://www.bing.com/search?q=yanqing')).toBeNull();
    expect(classifyAiReferrer('https://www.google.com/search?q=yanqing')).toBeNull();
    expect(classifyAiReferrer('https://www.linkedin.com/feed/')).toBeNull();
    expect(classifyAiReferrer('')).toBeNull();
  });

  it('normalizes AI referrers into utm_source/utm_medium without overwriting explicit UTMs', () => {
    const fromPerplexity = readAttributionFromLocation(
      { pathname: '/homer', search: '' },
      'https://www.perplexity.ai/search/homer-personal-ai'
    );
    expect(fromPerplexity.utm_source).toBe('perplexity');
    expect(fromPerplexity.utm_medium).toBe(AI_REFERRER_MEDIUM);
    expect(fromPerplexity.referrer).toBe('https://www.perplexity.ai/search/homer-personal-ai');

    const fromChatGptWithUtm = readAttributionFromLocation(
      { pathname: '/project/supreme-metric', search: '?utm_source=chatgpt.com' },
      'https://chatgpt.com/'
    );
    expect(fromChatGptWithUtm.utm_source).toBe('chatgpt.com');
    expect(fromChatGptWithUtm.utm_medium).toBe(AI_REFERRER_MEDIUM);

    const explicitMedium = readAttributionFromLocation(
      { pathname: '/consult', search: '?utm_source=chatgpt.com&utm_medium=citation' },
      'https://chatgpt.com/'
    );
    expect(explicitMedium.utm_source).toBe('chatgpt.com');
    expect(explicitMedium.utm_medium).toBe('citation');
  });

  it('persists first-touch attribution across tabs/sessions for 30 days and expires afterward', () => {
    const day0 = Date.UTC(2026, 11, 1, 12, 0, 0);
    window.history.replaceState({}, '', '/homer?utm_source=github');
    captureAttribution(day0);

    // Clearing sessionStorage simulates closing the tab and returning days later.
    window.sessionStorage.clear();

    const day15 = day0 + 15 * 24 * 60 * 60 * 1000;
    window.history.replaceState({}, '', '/consult?utm_source=other');
    captureAttribution(day15);

    const midWindow = getAttribution(day15);
    expect(midWindow.utm_source).toBe('github');
    expect(midWindow.landing_path).toBe('/homer?utm_source=github');
    expect(Object.keys(midWindow).sort()).toEqual(
      ['landing_path', 'referrer', 'utm_campaign', 'utm_content', 'utm_medium', 'utm_source', 'utm_term'].sort()
    );

    // After 30 days, attribution expires and a new first touch can be recorded.
    const day31 = day0 + ATTRIBUTION_TTL_MS + 1000;
    expect(Object.values(getAttribution(day31)).every((v) => v === null)).toBe(true);

    window.history.replaceState({}, '', '/consult?utm_source=perplexity');
    captureAttribution(day31);
    const fresh = getAttribution(day31);
    expect(fresh.utm_source).toBe('perplexity');
    expect(fresh.utm_medium).toBe(AI_REFERRER_MEDIUM);
  });

  it('returns all-null fields when nothing was captured', () => {
    expect(Object.values(getAttribution()).every((v) => v === null)).toBe(true);
  });
});
