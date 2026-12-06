// Shared dynamic import loaders used by React.lazy in App.tsx and intent-based
// route prefetching (lib/routePrefetch.ts). Keeping them in one module ensures
// both paths hit identical Vite chunk boundaries.

export const loadLandingPage = () => import('../components/LandingPageFlow');
export const loadProjectView = () => import('../components/ProjectView');
export const loadGenerativeUI = () =>
  import('../components/generativeUiDashboard/GenerativeUIPage').then((m) => ({
    default: m.GenerativeUIPage,
  }));
export const loadMingEngine = () =>
  import('../components/generativeUiDashboard/MingEnginePage').then((m) => ({
    default: m.MingEnginePage,
  }));
export const loadFortuneIntroRoute = () => import('../components/FortuneAgentIntroRoute');
export const loadFortuneHub = () =>
  import('../components/generativeUiDashboard/FortuneAgentHub').then((m) => ({
    default: m.FortuneAgentHub,
  }));
export const loadFortuneCompatibility = () =>
  import('../components/generativeUiDashboard/FortuneAgentCompatibility').then((m) => ({
    default: m.FortuneAgentCompatibility,
  }));
export const loadFortuneLuckyDay = () =>
  import('../components/generativeUiDashboard/FortuneAgentLuckyDay').then((m) => ({
    default: m.FortuneAgentLuckyDay,
  }));
export const loadFortuneLuckDraw = () =>
  import('../components/generativeUiDashboard/FortuneAgentLuckDraw').then((m) => ({
    default: m.FortuneAgentLuckDraw,
  }));
export const loadFortuneCustomWish = () =>
  import('../components/generativeUiDashboard/FortuneAgentCustomWish').then((m) => ({
    default: m.FortuneAgentCustomWish,
  }));
export const loadFortuneResultShell = () =>
  import('../components/generativeUiDashboard/FortuneResultShell').then((m) => ({
    default: m.FortuneResultShell,
  }));
export const loadAskDemo = () =>
  import('../components/generativeUiDashboard/fortune/AskDemoPage').then((m) => ({
    default: m.AskDemoPage,
  }));
export const loadConsultingPage = () =>
  import('../components/consulting/ConsultingPage').then((m) => ({
    default: m.ConsultingPage,
  }));
export const loadMeetPage = () =>
  import('../components/consulting/MeetPage').then((m) => ({
    default: m.MeetPage,
  }));
export const loadBlogIndex = () => import('../components/blog/BlogIndexPage');
export const loadBlogPost = () => import('../components/blog/BlogPostPage');
export const loadHomerLite = () => import('../components/homer-lite/HomerLitePage');
export const loadSupremeMetric = () => import('../components/SupremeMetricPage');
export const loadAuthCallback = () => import('../components/AuthCallback');
