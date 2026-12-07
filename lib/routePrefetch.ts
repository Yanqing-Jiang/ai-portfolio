import {
  loadLandingPage,
  loadProjectView,
  loadGenerativeUI,
  loadMingEngine,
  loadFortuneIntroRoute,
  loadFortuneHub,
  loadFortuneCompatibility,
  loadFortuneLuckyDay,
  loadFortuneLuckDraw,
  loadFortuneCustomWish,
  loadConsultingPage,
  loadMeetPage,
  loadBlogIndex,
  loadBlogPost,
  loadHomerLite,
  loadSupremeMetric,
} from './routeLoaders';

const prefetched = new Set<string>();

function shouldSkipPrefetch(): boolean {
  if (typeof navigator === 'undefined') return true;
  const conn = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (!conn) return false;
  return Boolean(conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g');
}

function runOnce(key: string, loader: () => Promise<unknown>): void {
  if (prefetched.has(key)) return;
  prefetched.add(key);
  loader().catch(() => {
    prefetched.delete(key);
  });
}

const LEGACY_IDS = new Set([
  'global-inventory-dashboard',
  'time-series-forecasting-pre',
  'supplier-review-system',
  'capex-project-tracker',
  'engagement-intake-pre',
]);

const CHAT_IDS = new Set([
  'agentic-trade-bot',
  'llm-invoice-processor',
  'ask-my-resume',
  'goggins-gpt',
  'research-gpt',
]);

/**
 * Prefetch the lazy JS chunk(s) for an internal route path on hover/focus.
 * Deduplicated per route and disabled on Save-Data / 2G connections.
 */
const prefetchedDocs = new Set<string>();
// Adds a low-priority <link rel="prefetch"> for a same-origin document (once).
const prefetchDocument = (href: string) => {
  if (typeof document === 'undefined' || prefetchedDocs.has(href)) return;
  prefetchedDocs.add(href);
  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.href = href;
  document.head.appendChild(link);
};

export function prefetchRoute(rawPath?: string): void {
  if (!rawPath || shouldSkipPrefetch()) return;
  if (/^https?:\/\//i.test(rawPath) || rawPath.startsWith('mailto:') || rawPath.startsWith('#')) {
    return;
  }

  const pathname = rawPath.split(/[?#]/)[0] || '/';

  if (pathname === '/') {
    runOnce('/', loadLandingPage);
    return;
  }
  if (pathname === '/consult') {
    runOnce('/consult', loadConsultingPage);
    return;
  }
  if (pathname === '/meet') {
    runOnce('/meet', loadMeetPage);
    return;
  }
  if (pathname === '/homer') {
    runOnce('/homer', loadHomerLite);
    return;
  }
  if (pathname === '/supreme-metric' || pathname === '/project/supreme-metric') {
    runOnce('/supreme-metric', loadSupremeMetric);
    // The page is an iframe around a static film: warm its document too, so the
    // frame paints from cache right after the click.
    prefetchDocument('/embed/supreme-metric/index.html');
    return;
  }
  if (pathname === '/blog' || pathname.startsWith('/blog/tag/')) {
    runOnce('/blog', loadBlogIndex);
    return;
  }
  if (pathname.startsWith('/blog/')) {
    const slug = pathname.slice('/blog/'.length);
    runOnce('/blog/:slug', loadBlogPost);
    if (slug && !prefetched.has(`blog-mdx:${slug}`)) {
      prefetched.add(`blog-mdx:${slug}`);
      import('./blog/meta')
        .then((m) => m.prefetchPostBody(slug))
        .catch(() => {
          prefetched.delete(`blog-mdx:${slug}`);
        });
    }
    return;
  }
  if (pathname === '/project/agent-to-ui') {
    runOnce('/project/agent-to-ui', loadGenerativeUI);
    return;
  }
  if (pathname === '/project/ming-engine') {
    runOnce('/project/ming-engine', loadMingEngine);
    return;
  }
  if (pathname === '/project/fortune-agent') {
    runOnce('/project/fortune-agent', loadFortuneIntroRoute);
    return;
  }
  if (pathname === '/project/fortune-agent/explore') {
    runOnce('/project/fortune-agent/explore', loadFortuneHub);
    return;
  }
  if (pathname === '/project/fortune-agent/compatibility') {
    runOnce('/project/fortune-agent/compatibility', loadFortuneCompatibility);
    return;
  }
  if (pathname === '/project/fortune-agent/lucky-day') {
    runOnce('/project/fortune-agent/lucky-day', loadFortuneLuckyDay);
    return;
  }
  if (pathname === '/project/fortune-agent/luck-draw') {
    runOnce('/project/fortune-agent/luck-draw', loadFortuneLuckDraw);
    return;
  }
  if (pathname === '/project/fortune-agent/custom-wish') {
    runOnce('/project/fortune-agent/custom-wish', loadFortuneCustomWish);
    return;
  }
  if (pathname.startsWith('/project/')) {
    const id = pathname.slice('/project/'.length);
    runOnce('/project/:id', loadProjectView);
    if (
      id === 'next-gen-analytics-agent' ||
      id === 'conversational-analytics' ||
      id === 'next-gen-analytics-sql'
    ) {
      runOnce('demo:conv-analytics', () =>
        import('../components/conversationalAnalytics/ConversationalAnalyticsPage')
      );
    } else if (id === 'linkedin-photo') {
      runOnce('demo:linkedin-photo', () => import('../components/linkedinPhoto/Page'));
    } else if (LEGACY_IDS.has(id)) {
      runOnce('demo:legacy', () => import('../components/LegacyProjectPage'));
    } else if (CHAT_IDS.has(id)) {
      runOnce('demo:chat', () => import('../components/Chat'));
    }
  }
}
