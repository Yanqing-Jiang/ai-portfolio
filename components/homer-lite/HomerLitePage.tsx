import './fonts.css';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
// @ts-ignore
import { Helmet } from 'react-helmet-async';
import { HOMER_THEME } from './theme';
import Hero from './sections/Hero';
import Why from './sections/Why';
import Architecture from './sections/Architecture';
import Lessons from './sections/Lessons';
import Roadmap from './sections/Roadmap';
import CTA from './sections/CTA';
import ProjectExtras from '../ProjectExtras';
import { PROJECT_DATA } from '../../constants';
import { buildPersonSchema } from '../../constants/structuredData';
import { DEFAULT_TWITTER_HANDLE, PERSON_REF, projectOgImage } from '../../constants/seo';

const HOMER_PROJECT = PROJECT_DATA.flatMap((y) => y.projects).find((p) => p.id === 'homer');

// Function: HomerLitePage — entry point for the /homer route.
// Section flow (live-product framing, not case study):
//   Hero (typewriter boot sequence + fixed LIVE pill) →
//   Why ("1000s of agents, this one works for ME" — three Before/After couplets) →
//   Architecture (six subsystems, each tab has a live sandboxed chatbox) →
//   Lessons → Roadmap → CTA (consulting)
//
// Retired 2026-08-29 (Yanqing: "too busy, audience couldn't tell what it does"):
//   TryHomer ("Not a chat interface" telemetry traces), MemorySearchDemo
//   ("Interrogate Homer's memory" — live search moved into the Architecture
//   Memory tab), MemoryLifecycleDemo (Ava scenario + fake extractor — replaced
//   by a real extractor dry-run in the Memory tab), MorningRoutineCast.
//   Files kept under sections/ until the playable Architecture ships; the
//   MemorySearchDemo fetch/trace code is the reference for the Memory tab.
//
// Sections retired over time, and why — the files were deleted 2026-07-25 after
// sitting unimported for months; recover from git history if any is revived:
//   Metrics (2026-05-13) — placeholder tiles were never wired to real ECharts
//     panels and the page reads cleaner without them.
//   ProofStrip (2026-05-13) — its four credibility one-liners are expressed in
//     the Hero terminal boot block itself.
//   MorningRoutineVideo (2026-07-06) — a missing WebM probe could be answered by
//     the SPA fallback as 200-with-HTML, producing an empty video box in prod.
//   MemorySchema, OssCard, RollingNumber — superseded by the sections above.
//
// Hero redesigned 2026-05-13 — replaced the static `$ homer --status` block
// with a character-by-character typewriter boot sequence (ported from
// pro-C-typewriter.html). LIVE badge moved to a fixed top-right pill.
//
// Provides Lenis smooth-scroll over the inherited <main> scroller (mirrors
// LandingPageFlow), Helmet meta block, and a top progress bar.

const HOMER_URL = 'https://yanqing.app/homer';
const HOMER_DESCRIPTION =
  'Homer is my live personal AI operating system: SQLite memory, four CLI executors, 24 scheduled jobs and MCP tools, running on a Mac Mini since November 2025.';

const homerSoftwareSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Homer',
  applicationCategory: 'ProductivityApplication',
  operatingSystem: 'macOS',
  url: HOMER_URL,
  description: HOMER_DESCRIPTION,
  image: projectOgImage('homer'),
  creator: PERSON_REF,
  author: PERSON_REF,
  featureList: [
    'SQLite-backed memory with FTS5 and vector retrieval',
    'Four CLI executors: codex, claude, gemini, opencode',
    '24 scheduled jobs',
    'Telegram and voice escalation loops',
  ],
};

// The site-wide Person node (same @id and sameAs as home), not a second
// "Yanqing Jiang" entity with a different LinkedIn slug.
const homerPersonSchema = buildPersonSchema();

const homerBreadcrumbSchema = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Home',
      item: 'https://yanqing.app/',
    },
    {
      '@type': 'ListItem',
      position: 2,
      name: 'Homer',
      item: HOMER_URL,
    },
  ],
};

const HomerLitePage: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const mainEl = document.querySelector('main');
    if (!mainEl) return;

    const lenis = new Lenis({
      wrapper: mainEl as HTMLElement,
      content: mainEl as HTMLElement,
      duration: 0.85,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      touchMultiplier: 1.5,
      infinite: false,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    const onScroll = () => {
      const max = (mainEl as HTMLElement).scrollHeight - (mainEl as HTMLElement).clientHeight;
      if (max <= 0) return;
      setProgress(Math.min(1, (mainEl as HTMLElement).scrollTop / max));
    };
    lenis.on('scroll', onScroll);
    onScroll();

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const handleTryHomer = useCallback(() => {
    const target = document.getElementById('architecture');
    if (!target) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const lenis = lenisRef.current;
    if (lenis) {
      lenis.scrollTo(target, {
        offset: 0,
        immediate: prefersReduced,
        duration: prefersReduced ? 0 : 0.9,
      });
    } else {
      target.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  }, []);

  return (
    <>
      <Helmet>
        <title>Homer — Personal AI Operating System · Yanqing Jiang</title>
        <meta
          name="description"
          content={HOMER_DESCRIPTION}
        />
        <meta property="og:title" content="Homer — Personal AI Operating System" />
        <meta
          property="og:description"
          content="A live personal AI OS. Multi-CLI orchestration, hybrid memory, scheduled agents. Try a few real commands from the public console."
        />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={HOMER_URL} />
        <meta property="og:image" content={projectOgImage('homer')} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content={DEFAULT_TWITTER_HANDLE} />
        <meta name="twitter:title" content="Homer — Personal AI Operating System" />
        <meta name="twitter:description" content={HOMER_DESCRIPTION} />
        <meta name="twitter:image" content={projectOgImage('homer')} />
        <meta name="theme-color" content={HOMER_THEME.bg} />
        <link rel="canonical" href={HOMER_URL} />
        <script type="application/ld+json">{JSON.stringify(homerSoftwareSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(homerPersonSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(homerBreadcrumbSchema)}</script>
      </Helmet>

      {/* Top reading-progress bar */}
      <div
        className="fixed top-[env(safe-area-inset-top)] left-0 right-0 h-px z-[60] origin-left"
        style={{
          background: HOMER_THEME.accent,
          transform: `scaleX(${progress})`,
          transformOrigin: '0 0',
          transition: 'transform 80ms linear',
          opacity: progress > 0.005 ? 0.9 : 0,
          pointerEvents: 'none',
        }}
      />

      <div
        ref={containerRef}
        className="relative w-full overflow-x-hidden"
        style={{
          background: HOMER_THEME.bg,
          color: HOMER_THEME.text,
          minHeight: '100vh',
        }}
      >
        <div className="relative z-10">
          <Hero onTryHomer={handleTryHomer} />
          <Why />
          <Architecture />
          <Lessons />
          <Roadmap />
          {HOMER_PROJECT && <ProjectExtras project={HOMER_PROJECT} hideFacts hideCta variant="homer" />}
          <CTA />

          <footer
            className="border-t mt-12 py-12 px-4 md:px-6 text-center"
            style={{ borderColor: HOMER_THEME.divider }}
          >
            <div
              className="text-xs"
              style={{ fontFamily: HOMER_THEME.fontMono, color: HOMER_THEME.textMuted }}
              suppressHydrationWarning
            >
              homer · live · &copy; {new Date().getFullYear()} yanqing jiang
            </div>
          </footer>
        </div>
      </div>
    </>
  );
};

export default HomerLitePage;
