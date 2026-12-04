import { beforeEach, describe, expect, it } from 'vitest';
import { captureAttribution, getAttribution, readAttributionFromLocation } from '@/lib/attribution';

describe('first-touch attribution', () => {
  beforeEach(() => {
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

  it('records only the first page view of the session', () => {
    window.history.replaceState({}, '', '/project/homer?utm_source=github');
    captureAttribution();
    window.history.replaceState({}, '', '/consult?utm_source=other');
    captureAttribution();
    const a = getAttribution();
    expect(a.utm_source).toBe('github');
    expect(a.landing_path).toBe('/project/homer?utm_source=github');
    expect(Object.keys(a).sort()).toEqual(
      ['landing_path', 'referrer', 'utm_campaign', 'utm_content', 'utm_medium', 'utm_source', 'utm_term'].sort()
    );
  });

  it('returns all-null fields when nothing was captured', () => {
    expect(Object.values(getAttribution()).every((v) => v === null)).toBe(true);
  });
});
