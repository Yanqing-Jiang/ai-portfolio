# yanqing.app Frontend Performance Pass — Results

Branch: `perf/2026-12-05` (worktree from `main` @ `beed227`, compared against `baseline-dist`)  
Date: 2026-12-05  
Scope: Recommendations #1–#9 (frontend only; #10 Cloudflare dashboard changes and all `backend/` Python changes skipped per brief).

---

## 1. Per-Route Bundle & Document Weight (Before vs. After)

Computed from `baseline-dist` vs. rebuilt `dist` across each route's `<script type="module">`, `<link rel="modulepreload">`, `<link rel="stylesheet">` (same-origin), and HTML document (`gzip -9`, Brotli level 11).

| Route | Eager JS Raw (Before → After) | Eager JS Gzip (Before → After) | Eager JS Brotli (Before → After) | Δ JS Br | CSS Raw / Br (Before → After) | HTML Raw / Br (Before → After) |
|---|---:|---:|---:|---:|---:|---:|
| `/` | 1,917.1 kB → **337.6 kB** | 545.7 kB → **107.3 kB** | 441.5 kB → **92.8 kB** | **−79.0%** | 161.1 / 18.4 kB → 162.1 / 18.7 kB | 84.2 / 9.6 kB → 85.1 / 9.8 kB |
| `/consult` | 1,917.1 kB → **489.6 kB** | 545.7 kB → **159.6 kB** | 441.5 kB → **139.2 kB** | **−68.5%** | 161.1 / 18.4 kB → 162.1 / 18.7 kB | 19.2 / 4.0 kB → 20.7 / 4.4 kB |
| `/homer` | 1,917.1 kB → **492.6 kB** | 545.7 kB → **161.3 kB** | 441.5 kB → **140.9 kB** | **−68.1%** | 161.1 / 18.4 kB → 162.6 / 18.9 kB *(+Fraunces)* | 42.5 / 7.6 kB → 45.8 / 7.8 kB |
| `/blog` | 1,917.1 kB → **306.9 kB** | 545.7 kB → **98.6 kB** | 441.5 kB → **85.2 kB** | **−80.7%** | 161.1 / 18.4 kB → 162.1 / 18.7 kB | 24.2 / 4.1 kB → 24.4 / 4.2 kB |
| `/blog/dont-build-agents-build-skill` | 1,917.1 kB → **337.6 kB** | 545.7 kB → **111.4 kB** | 441.5 kB → **96.0 kB** | **−78.3%** | 161.1 / 18.4 kB → 162.1 / 18.7 kB | 28.3 / 7.0 kB → 29.0 / 7.2 kB |
| `/project/fortune-agent` | 1,917.1 kB → **450.6 kB** | 545.7 kB → **147.9 kB** | 441.5 kB → **128.9 kB** | **−70.8%** | 161.1 / 18.4 kB *(+226.5 kB blocking Noto CSS)* → 162.6 / 19.0 kB *(+5.2 kB 7-glyph woff2)* | 17.6 / 3.7 kB → 18.2 / 3.9 kB |
| `/project/next-gen-analytics-agent` | 1,917.1 kB → **695.9 kB** | 545.7 kB → **219.2 kB** | 441.5 kB → **191.7 kB** | **−56.6%** | 161.1 / 18.4 kB → 162.1 / 18.7 kB | 37.2 / 6.8 kB → 39.4 / 6.4 kB |
| `/project/agent-to-ui` | 1,917.1 kB → **622.2 kB** | 545.7 kB → **197.5 kB** | 441.5 kB → **171.8 kB** | **−61.1%** | 161.1 / 18.4 kB → 162.1 / 18.7 kB | 33.4 / 5.8 kB → 34.7 / 6.1 kB |
| `/project/llm-invoice-processor` | 1,917.1 kB → **661.6 kB** | 545.7 kB → **214.4 kB** | 441.5 kB → **187.3 kB** | **−57.6%** | 161.1 / 18.4 kB → 162.1 / 18.7 kB | 19.5 / 4.3 kB → 19.9 / 4.5 kB |
| `/project/capex-project-tracker` | 1,917.1 kB → **458.9 kB** | 545.7 kB → **150.3 kB** | 441.5 kB → **131.0 kB** | **−70.3%** | 161.1 / 18.4 kB → 162.1 / 18.7 kB | 18.3 / 4.0 kB → 18.8 / 4.1 kB |
| `/project/linkedin-photo` | 1,917.1 kB → **563.5 kB** | 545.7 kB → **183.4 kB** | 441.5 kB → **160.0 kB** | **−63.8%** | 161.1 / 18.4 kB → 162.1 / 18.7 kB | 27.4 / 5.8 kB → 29.2 / 6.2 kB |
| `/supreme-metric` | 1,917.1 kB → **316.3 kB** | 545.7 kB → **102.7 kB** | 441.5 kB → **88.7 kB** | **−79.9%** | 161.1 / 18.4 kB → 162.1 / 18.7 kB | 12.7 / 2.8 kB → 13.0 / 2.9 kB |

*Notes:*
- External render-blocking Google Fonts CSS (**28.1 kB** on every route + **226.5 kB** `Noto Serif SC` on `/project/fortune-agent*`) is completely eliminated from initial HTML; replaced with self-hosted `@font-face` declarations (~1.0 kB added to global CSS, **47 kB** `inter-latin-var.woff2`, **31 kB** `jetbrains-mono-latin-var.woff2`, **66 kB** `fraunces-latin-var.woff2` scoped only to `/homer`, and **5.2 kB** 7-glyph `noto-serif-sc-intro.woff2` scoped to `/project/fortune-agent`).
- **Async / On-Demand Chunks:**
  - `vendor-react`: **216.7 kB raw / 68.5 kB gz / 59.3 kB br** (now properly contains `react-dom/client` + `react/jsx-runtime`, isolated in immutable cache).
  - `vendor-framer`: **119.8 kB raw / 39.7 kB gz / 35.5 kB br** — **0 bytes loaded on `/`, `/blog`, `/blog/:slug`, `/supreme-metric`** (loaded only on routes using animations or when opening lazy `SidebarDrawer`).
  - `supabaseAuth` (`@supabase/auth-js` `GoTrueClient` only — dropped `realtime-js`, `storage-js`, `postgrest-js`): **87.5 kB raw / 21.6 kB gz / 18.8 kB br** — **0 bytes loaded for anonymous visitors on any route**; fetched only when signing in, on `/auth/callback`, or when an `sb-*-auth-token` key already exists in `localStorage`.
  - **ECharts (`LazyECharts`)**: Baseline monolithic chunk was **1,053.3 kB raw (348.5 kB gz / 276.0 kB br)** → tree-shaken `echartsCore` (`line`, `bar`, `pie`, `heatmap`, `radar`, `graph` + Canvas & SVG renderers) is **681.1 kB raw (228.4 kB gz / 191.1 kB br)** (**−35.3% raw / −30.8% br**), with automatic fallback to `echartsFull` (**+384.7 kB raw**) only if an LLM emits an unregistered series/component type (`toolbox`, `dataZoom`, `boxplot`, `treemap`, `sankey`, etc.).

---

## 2. Home (`/`) Image & Video Transfer (Before vs. After)

### Initial Load (1440×900, before scrolling — measured in headless Chromium)
| Media Type | Before (`baseline-dist`) | After (`dist`) | Δ |
|---|---:|---:|---:|
| Video (`.mp4`) | 4,332,073 B unique *(8,664,146 B across 14 fetches due to `createRoot` DOM rebuild re-requesting all 7 videos)* | **0 B** (0 requests) | **−100%** |
| Images (posters + eager/near-fold covers) | 485,039 B *(282.7 kB posters + 202.3 kB `supreme-metric/cover.png`)* | **375,234 B** *(282.7 kB posters + 92.5 kB first 4 WebP covers)* | **−22.6%** |
| **Total initial-load media** | **4,817,112 B unique** *(9,149,185 B transferred)* | **375,234 B** | **−92.2%** *(−95.9% vs. transfer)* |

### Full-Scroll Total on `/` (All 10 static covers + 7 posters + 7 videos)
| Asset Group | Before | After (800w WebP / 480w WebP) | Δ |
|---|---:|---:|---:|
| 10 Static Cover Images (Azure PNGs + local PNG) | 10,502,373 B (10.02 MiB) | **231,608 B** (800w) / **115,234 B** (480w) | **−97.8% / −98.9%** |
| 7 Local `.mp4` Videos (`R-Script-1.mp4`: 1,705,742 B → 237,994 B) | 4,332,073 B (4.13 MiB) | **2,864,325 B** (2.73 MiB) | **−33.9%** |
| 7 Local `-poster.webp` Posters | 282,698 B | 282,698 B | 0% |
| **Total Full-Scroll Media** | **15,117,144 B (14.42 MiB)** | **3,378,631 B (3.22 MiB @ 800w)** | **−77.7%** |

---

## 3. Prerendered HTML Text & SEO Verification (All 50 HTML Pages)

Script-based comparison across all **50 prerendered HTML files** in `baseline-dist` vs. `dist` (stripping `<script>`, `<style>`, HTML comments, and tags, normalizing whitespace; plus comparing `<title>`, `<meta name="description">`, `<link rel="canonical">`, and every `application/ld+json` block):

- **Visible body text diffs:** **0 / 50** (100% character-for-character identical across every route; 0 out-of-order React `$RC` streaming placeholders thanks to the two-pass SSR warm-up + `renderToString` in `ssr/entry-server.tsx`).
- **Title / meta description / canonical diffs:** **0 / 50**.
- **JSON-LD diffs:** **2 / 50** — strictly expected `VideoObject.thumbnailUrl` updates resulting from Recommendation #3 migrating project `posterUrl` from Azure Blob to self-hosted `/media/covers/*.webp`:
  1. `project/llm-invoice-processor.html`: `https://yanqinghot.blob.core.windows.net/public-access/Deal-Matching-poster.jpg` → `https://yanqing.app/media/covers/deal-matching-poster-600.webp`
  2. `project/next-gen-analytics-agent.html`: `https://yanqinghot.blob.core.windows.net/public-access/next-gen-analytics-agent-hero-poster.jpg` → `https://yanqing.app/media/covers/next-gen-analytics-agent-poster-800.webp`
- All `og:image` / `twitter:image` tags remain unchanged.

---

## 4. Headless Browser Verification & Visual Comparison

Verified via Playwright (`chromium_headless_shell-1243`) serving `baseline-dist` and `dist` over localhost HTTP with Cloudflare Pages clean-URL routing:

- **All 9 required routes + 3 extra hydration routes rendered cleanly with 0 console errors, 0 page errors, and 0 React hydration warnings:**
  - `/`, `/consult`, `/consult?path=enterprise`, `/homer`, `/blog`, `/blog/dont-build-agents-build-skill`, `/project/fortune-agent`, `/project/fortune-agent/explore`, `/project/next-gen-analytics-agent`, `/project/agent-to-ui`, `/project/llm-invoice-processor`, `/project/capex-project-tracker`.
  - *Ignored localhost→prod API errors:* 1 expected CORS/connection error each on `/project/next-gen-analytics-agent` and `/project/agent-to-ui`; **0 API calls** fired on `/project/llm-invoice-processor` initial mount (`Chat.tsx` lazy session verified).
- **Hydration & interactive checks:**
  - `hydrateRoot` DOM preservation on `/`: `window.__preHydrateH1 === document.querySelector('h1')` returned **`true`** (SSR `<h1>` survives hydration; `heroClipReveal` plays once).
  - Lazy `SidebarDrawer` on `/`: hover prefetches chunk, click opens drawer (`Close menu` visible, 0 errors).
  - Font requests verified per route: 0 requests to `fonts.googleapis.com` / `fonts.gstatic.com` on `/`, `/consult`, `/homer`, `/blog`, `/project/fortune-agent`.
- **Screenshots (36 PNGs)** saved to `/Users/yj/ai-portfolio-wt/perf-2026-12-05/.perf-screens/` (`before-<route>-{1440,390}.png` and `after-<route>-{1440,390}.png` for all 9 routes) and spot-checked visually (`home`, `consult`, `homer`, `blog`, `fortune-agent`, `next-gen-analytics-agent`, `agent-to-ui`, `llm-invoice-processor`, `capex-project-tracker`). Visual rendering matches baseline.

---

## 5. Build, Typecheck & Test Suite Results

- `npm run build`: **PASS** (client build, SSR build, 49 prerendered routes, `sitemap.xml`, `rss.xml`, `llms.txt`, `llms-full.txt`).
- `npx tsc --noEmit`: **PASS** (0 errors).
- `npx vitest run`: **PASS** — **13 / 13 test files, 112 / 112 tests passed** (0 failures, 0 skipped).
  - *Baseline comparison:* On baseline without a `.env` file in the worktree, 4 test suites (`tests/seo/geo.test.ts`, `tests/fortune/ask.test.tsx`, `tests/fortune/result.test.tsx`, `tests/fortune/cycle-years.test.tsx`) failed at module import because `services/auth.ts` eagerly threw on missing `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`. With dummy env vars, baseline passed 13/13 (109 passed, 3 `dist/` tests skipped). After #6's lazy auth refactor, all 13/13 suites (112/112 tests) pass even without `.env`.

---

## 6. Unreferenced `public/` Files (Not Deleted — Listed for Future Cleanup)

Per instructions, no `public/` files were deleted. The following 15 files (**26.16 MiB** total) are unreferenced in source/content:

| Size | File | Category |
|---:|---|---|
| 3.16 MiB | `public/blog/software-3-0-.../homer-hero-simplified-a.png` | Unused blog draft PNG |
| 3.13 MiB | `public/blog/software-3-0-.../homer-hero-simplified-c.png` | Unused blog draft PNG |
| 3.04 MiB | `public/blog/software-3-0-.../homer-hero-simplified-b.png` | Unused blog draft PNG |
| 2.21 MiB | `public/media/Capex-Project.webp` | Superseded animated WebP (MP4 + poster active) |
| 2.15 MiB | `public/blog/software-3-0-.../homer-agency-poster-faithful.png` | Unused blog draft PNG |
| 2.15 MiB | `public/blog/software-3-0-.../homer-agency-poster-minimal-type.png` | Unused blog draft PNG |
| 2.07 MiB | `public/blog/software-3-0-.../homer-agency-poster-tight.png` | Unused blog draft PNG |
| 1.77 MiB | `public/media/a2ui-hero.webp` | Superseded animated WebP (MP4 + poster active) |
| 1.64 MiB | `public/media/Engagement-Intake.webp` | Superseded animated WebP (MP4 + poster active) |
| 1.53 MiB | `public/media/fortune-teller-discovers-ai.webp` | Superseded animated WebP (MP4 + poster active) |
| 1.28 MiB | `public/blog/software-3-0-.../homer-hero-simplified-options.png` | Unused blog draft PNG |
| 1.07 MiB | `public/media/R-Script-1.webp` | Superseded animated WebP (MP4 + poster active) |
| 0.50 MiB | `public/media/side-bar.webp` | Superseded animated WebP (MP4 + poster active) |
| 0.41 MiB | `public/media/Email-PDF-Blurred-pbi.webp` | Superseded animated WebP (MP4 + poster active) |
| 0.05 MiB | `public/media/3-photo-rotate.webp` | Superseded animated WebP (MP4 + poster active) |

---

## 7. Changed & Added Files

### Modified
- `App.tsx` — route-level `React.lazy` + `<Suspense>`; removed eager Supabase/ProjectHelmet/ProjectExtras imports.
- `index.html` — removed Google Fonts preconnect/stylesheet; added self-hosted Inter preload, `Inter Fallback`, and conservative Speculation Rules (`prefetch`, `moderate`).
- `index.tsx` — `hydrateRoot` when `#root` has prerendered children, `createRoot` fallback otherwise.
- `globals.css` — self-hosted `Inter` and `JetBrains Mono` `@font-face` (`font-display: swap`) + metric-matched fallback faces.
- `vite.config.ts` — `mdxMetaPlugin()`, `build.manifest: true`, function `manualChunks` putting `react` / `react-dom` / `react/jsx-runtime` / `react-router-dom` into `vendor-react` and isolating `framer-motion` into `vendor-framer`.
- `vitest.config.ts` — registered `mdxMetaPlugin()`.
- `ssr/entry-server.tsx` — async two-pass `render()` (streaming `renderToReadableStream` + `allReady` warm-up followed by synchronous `renderToString`) for complete, in-order prerendered HTML with `React.lazy`.
- `scripts/prerender.mjs` — `await render(route)` plus manifest-driven route-specific `<link rel="modulepreload">` and `<link rel="stylesheet">` injection.
- `types.ts` — optional `systemInstruction`/`defaultPrompts`, added `hasChat`/`isLegacy` flags.
- `constants.ts` — moved heavy `systemInstruction`, `defaultPrompts`, and `contentHtml` to lazy detail files; updated cover/poster references to `/media/covers/*.webp` and `*-poster.webp` (all `ogImage` unchanged).
- `public/_headers` — added `Cache-Control: public, max-age=31536000, immutable` for `/fonts/*` and `/media/covers/*` (with `! Cache-Control` override).
- `public/media/R-Script-1.mp4` — re-encoded to 800×422 H.264 Main CRF 32 + `faststart` (1.71 MB → 238 KB).
- `components/ProjectMedia.tsx` — lazy `<video preload="none">` with `IntersectionObserver` play/pause + `<picture>`/`srcSet`/`sizes`/`width`/`height` for responsive WebP covers; dropped inner `<img>` inside `<video>`.
- `components/LandingPageFlow.tsx` — removed no-op `framer-motion` import (`<Reveal>` → `<div>`, native `usePrefersReducedMotion`); `eager={false}` + `sizes` on covers; switched to `lib/blog/meta`, `lib/links`, and `prefetchRoute`.
- `components/LegacyProjectPage.tsx` — reads lazy `PROJECT_LEGACY_HTML`; added `IntersectionObserver` to play/pause `video[data-lazy-video]`.
- `components/ProjectView.tsx` — lazy-loaded `ConversationalAnalyticsPage`, `LinkedInPhotoPage`, `LegacyProjectPage`, `Chat`; `loading="lazy"` + `sizes` on desktop hero media.
- `components/SidebarV2.tsx` — zero-Framer-Motion header shell; lazy `SidebarDrawer` prefetched on hover/focus; hover/focus route prefetch on nav links.
- `components/ProjectExtras.tsx` — switched to `lib/blog/meta` and `lib/links`.
- `components/ProjectHelmet.tsx` — route-scoped `preconnect` to `https://portfolio-api.yanqing.app` on live-demo projects only.
- `components/blog/BlogIndexPage.tsx`, `components/blog/BlogPostPage.tsx`, `components/blog/BlogHelmet.tsx` — switched to `lib/blog/meta` + per-post lazy MDX component loading + hover/focus prefetch.
- `components/consulting/ConsultingPage.tsx` — moved `readIntent()` into SSR-safe `useIsomorphicLayoutEffect` for clean `hydrateRoot`.
- `components/consulting/ConsultHelmet.tsx` — added `preconnect` to `https://portfolio-api.yanqing.app`.
- `components/homer-lite/HomerLitePage.tsx`, `components/homer-lite/theme.ts` — route-scoped `Fraunces` import + metric-matched fallback stacks.
- `components/conversationalAnalytics/ConversationalAnalyticsPage.tsx` — deterministic PRNG `ParticleField` + GPU-composited CSS `@keyframes` for particles and glow orbs.
- `components/generativeUiDashboard/FortuneAgentIntro.tsx`, `components/generativeUiDashboard/FortuneHelmet.tsx` — CSS `@keyframes` Beat 1 reveal (no SSR `opacity: 0` lock), 7-glyph self-hosted `Noto Serif SC` subset on intro, non-blocking client-loaded `Noto Serif SC` + API `preconnect` on Fortune screens.
- `components/generativeUiDashboard/renderer/Registry.tsx`, `components/generativeUiDashboard/renderer/ComponentRenderer.tsx` — `React.lazy` for all 9 Financial and 14 Fortune widgets wrapped in `<Suspense>`.
- `components/shared/LazyECharts.tsx` — `echarts/core` tree-shaken default with automatic fallback to full `echarts` for unregistered series/component types.
- `components/Chat.tsx` — renders ready welcome immediately with 0 mount API calls; lazily creates backend Gemini session on first user message / starter-prompt click; defers usage stats until input focus or sign-in.
- `services/auth.ts` — lazy `@supabase/auth-js` loading; checks `localStorage` for `sb-*-auth-token` before downloading any auth SDK; anonymous visitors download 0 KB of Supabase code.
- `lib/utils.ts` — re-exports `isFullPageLink` from `lib/links.ts`.

### Added
- `lib/blog/viteMdxMetaPlugin.ts` — Vite `enforce: 'pre'` plugin serving `*.mdx?meta` with frontmatter only.
- `lib/blog/meta.ts` — metadata-only blog index + cached per-post lazy MDX loader + `prefetchPostBody`.
- `lib/links.ts` — `isFullPageLink` isolated from `tailwind-merge`.
- `lib/routeLoaders.ts`, `lib/routePrefetch.ts` — shared dynamic route loaders and Save-Data-aware hover/focus prefetching.
- `lib/usePrefersReducedMotion.ts` — native media-query hook.
- `constants/coverImages.ts`, `constants/projectChatDetails.ts`, `constants/projectLegacyHtml.ts` — cover dimensions/widths manifest and split heavy project strings.
- `components/AuthCallback.tsx`, `components/FortuneAgentIntroRoute.tsx`, `components/SidebarDrawer.tsx`.
- `components/shared/echartsCore.tsx`, `components/shared/echartsFull.tsx`.
- `components/homer-lite/fonts.css`, `components/generativeUiDashboard/fortuneIntroFont.css`.
- `services/supabaseAuth.ts` — lazy `GoTrueClient`-only initializer.
- `public/fonts/{inter-latin-var,jetbrains-mono-latin-var,fraunces-latin-var,noto-serif-sc-intro}.woff2`.
- `public/media/covers/*.webp` (32 responsive 480w/800w/1200w WebP files for 12 cover/poster assets).
- `.perf-screens/*.png` (36 before/after verification screenshots — gitignored/untracked verification artifacts).

---

## 8. Risks & Skipped Items

- **Skipped per brief:** Recommendation #10 (Cloudflare dashboard Early Hints / edge caching rules) and all `backend/` Python changes (booking pool prewarm, `freebusy` TTL cache, backend response `Cache-Control` headers). Also skipped deleting unreferenced `public/` files (listed in Section 6 above) and converting blog article PNGs under `public/blog/` (out of cover-image scope).
- **CSS splitting note:** `@tailwindcss/typography` (`.prose`) and utility CSS remain in the shared ~18.7 kB br global stylesheet; route-scoped font CSS (`HomerLitePage`, `FortuneAgentIntroRoute`) is split and emitted per route via Vite's manifest.
- **Residual risks to monitor on deploy:**
  1. **Real-user Supabase sign-in / OAuth callback:** `services/supabaseAuth.ts` replicates `@supabase/supabase-js`'s exact `storageKey` (`sb-<project-ref>-auth-token`) and `GoTrueClient` options; verify Google/GitHub popup OAuth and token refresh once deployed against live `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.
  2. **ECharts LLM fallback:** All chart types used by frontend widgets (`line`, `bar`, `pie`, `heatmap`, `radar`, `graph`) and backend tools (`bar`, `line`, `pie`, `area`) are registered in `echartsCore.tsx`, and unrecognized types trigger `echartsFull.tsx`; verify live chart rendering on `/project/next-gen-analytics-agent` and `/project/agent-to-ui` after deploy.
  3. **Untracked verification folder:** `.perf-screens/` was written inside the worktree per acceptance instructions — exclude it before committing.
