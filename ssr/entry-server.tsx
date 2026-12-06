import { renderToReadableStream, renderToStaticMarkup, renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { HelmetProvider, type HelmetServerState } from 'react-helmet-async';
import { AppRoutes } from '../App';
import { PROJECT_DATA } from '../constants';
import { PROJECT_CANONICAL_PATHS, SITE_BASE_URL, projectCanonicalUrl } from '../constants/seo';
import type { ProjectCaseStudy, ProjectFaqItem } from '../types';
import { FORTUNE_ROUTE_SLUGS } from '../lib/fortuneRoutes';
import { allPosts, allTags } from '../lib/blog/mdx';

export interface RenderResult {
  html: string;
  headTags: string;
}

// Fortune Agent screens that are real pages (own title + canonical via
// FortuneHelmet). Result screens stay client-only (see public/_redirects).
export const FORTUNE_PAGE_ROUTES = [
  '/project/fortune-agent/explore',
  ...Object.values(FORTUNE_ROUTE_SLUGS).map((slug) => `/project/fortune-agent/${slug}`),
];

// Prerendered but deliberately NOT in the sitemap: noindex pages (/meet,
// tag facets, the legacy ming-engine screen) and the thin Fortune intake forms.
export const NON_SITEMAP_ROUTES = new Set<string>([
  '/meet',
  '/project/ming-engine',
  ...FORTUNE_PAGE_ROUTES,
  ...allTags.map((tag) => `/blog/tag/${tag}`),
]);

// A post whose frontmatter canonical points at another URL was merged into
// it: public/_redirects 301s the old slug, so it is neither prerendered nor
// listed in the sitemap (a prerendered file would also shadow the redirect).
const isMergedPost = (post: (typeof allPosts)[number]) =>
  Boolean(post.frontmatter.canonical) && post.frontmatter.canonical !== `${SITE_BASE_URL}/blog/${post.slug}`;
const livePosts = allPosts.filter((post) => !isMergedPost(post));
export const MERGED_POST_SLUGS = allPosts.filter(isMergedPost).map((post) => post.slug);

// Every route written to dist/ as <route>.html by scripts/prerender.mjs.
// Projects with a dedicated top-level page (PROJECT_CANONICAL_PATHS, e.g.
// homer -> /homer) are not prerendered under /project/: _redirects 301s them.
export const getRoutes = (): string[] => [
  '/',
  '/consult',
  '/meet',
  '/homer',
  '/supreme-metric',
  ...PROJECT_DATA.flatMap((year) =>
    year.projects.filter((project) => !PROJECT_CANONICAL_PATHS[project.id]).map((project) => `/project/${project.id}`)
  ),
  ...FORTUNE_PAGE_ROUTES,
  '/project/ming-engine',
  '/blog',
  ...livePosts.map((post) => `/blog/${post.slug}`),
  ...allTags.map((tag) => `/blog/tag/${tag}`),
];

interface SitemapUrl {
  loc: string;
  /** Real content date when known. Omitted => prerender derives it from git. */
  lastModified?: string;
  /** Repo paths whose last git commit dates this page (used when lastModified is absent). */
  sourceFiles?: string[];
  changefreq?: string;
  priority?: number;
}

const toIsoDate = (value?: string) => {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
};

const newestPostDate = () =>
  livePosts
    .map((post) => toIsoDate(post.frontmatter.updatedAt ?? post.frontmatter.publishedAt))
    .filter((value): value is string => Boolean(value))
    .sort()
    .pop();

export const getSitemapEntries = (): { pages: SitemapUrl[]; projects: SitemapUrl[] } => {
  // Projects whose canonical lives elsewhere (homer -> /homer) are listed once,
  // under their canonical URL, in `pages`.
  const projects: SitemapUrl[] = PROJECT_DATA.flatMap((year) =>
    year.projects
      .filter((project) => !PROJECT_CANONICAL_PATHS[project.id])
      .map((project) => ({
        loc: projectCanonicalUrl(project.id),
        lastModified: toIsoDate(project.dateModified ?? project.datePublished),
        changefreq: 'monthly',
        priority: 0.85,
      }))
  );

  const pages: SitemapUrl[] = [
    {
      loc: `${SITE_BASE_URL}/`,
      sourceFiles: ['components/LandingPageFlow.tsx', 'constants.ts', 'constants/seo.ts'],
      changefreq: 'weekly',
      priority: 1.0,
    },
    {
      loc: `${SITE_BASE_URL}/consult`,
      sourceFiles: ['components/consulting'],
      changefreq: 'monthly',
      priority: 0.9,
    },
    {
      loc: `${SITE_BASE_URL}/homer`,
      sourceFiles: ['components/homer-lite'],
      changefreq: 'monthly',
      priority: 0.92,
    },
    {
      loc: `${SITE_BASE_URL}/supreme-metric`,
      sourceFiles: ['components/SupremeMetricPage.tsx', 'public/embed/supreme-metric'],
      changefreq: 'monthly',
      priority: 0.9,
    },
    {
      loc: `${SITE_BASE_URL}/blog`,
      lastModified: newestPostDate(),
      changefreq: 'weekly',
      priority: 0.95,
    },
  ];

  const blogPosts: SitemapUrl[] = livePosts.map((post) => ({
    loc: `${SITE_BASE_URL}/blog/${post.slug}`,
    lastModified: toIsoDate(post.frontmatter.updatedAt ?? post.frontmatter.publishedAt),
    changefreq: 'monthly',
    priority: 0.8,
  }));

  return { pages: [...pages, ...blogPosts], projects };
};

/**
 * RSS feed payload — one entry per non-draft post, newest first, with the
 * full body rendered to static HTML so feed readers (including Google Reader
 * archives, FreshRSS, NetNewsWire, Feedly) get the complete article without
 * needing to follow the link.
 *
 * Image src in rendered HTML stays as `/blog/<slug>/...` (root-relative);
 * scripts/generate-rss.mjs absolutizes them to https://yanqing.app/blog/...
 * during XML emit so feed readers can resolve them.
 */
export interface RssEntry {
  slug: string;
  title: string;
  description: string;
  url: string;
  publishedAt: string;
  updatedAt?: string;
  tags: string[];
  heroUrl?: string;
  contentHtml: string;
}

export const getRssEntries = (): RssEntry[] => {
  return livePosts.map((post) => {
    const { Component, frontmatter } = post;
    let contentHtml = '';
    try {
      contentHtml = renderToStaticMarkup(<Component />);
    } catch (err) {
      // Don't poison the whole feed if one MDX component throws.
      contentHtml = `<p><em>Body unavailable in feed — read the full post on the site.</em></p>`;
      console.warn(`[rss] body render failed for ${post.slug}: ${(err as Error).message}`);
    }
    return {
      slug: post.slug,
      title: frontmatter.title,
      description: frontmatter.description,
      url: `${SITE_BASE_URL}/blog/${post.slug}`,
      publishedAt: frontmatter.publishedAt,
      updatedAt: frontmatter.updatedAt,
      tags: frontmatter.tags,
      heroUrl: frontmatter.hero?.src,
      contentHtml,
    };
  });
};

/**
 * LLM corpus payload — single source of truth for the build-time
 * `llms.txt` + `llms-full.txt` generator (scripts/generate-llms.mjs).
 * Mirrors getRssEntries but optimized for plain-text consumption: bodies are
 * rendered via renderToStaticMarkup then stripped of HTML so the output file
 * is RAG-friendly without inflating byte size with tag noise.
 *
 * Why route this through the SSR bundle (vs. reading PROJECT_DATA + MDX
 * directly in the script): the MDX components are React modules — only the
 * SSR bundle can render them in Node. Same constraint that drives the RSS
 * path.
 */
export interface LlmsCorpusProject {
  id: string;
  canonicalId?: string;
  title: string;
  description: string;
  url: string;
  technologies: string[];
  serviceTags: string[];
  statHighlights: string[];
  primaryMetric?: { label?: string; value: number; unitText?: string };
  datePublished?: string;
  dateModified?: string;
  caseStudy?: ProjectCaseStudy;
  faq?: ProjectFaqItem[];
}
export interface LlmsCorpusPost {
  slug: string;
  title: string;
  description: string;
  url: string;
  publishedAt: string;
  updatedAt?: string;
  tags: string[];
  /** Plain-text body, HTML stripped. Used for the llms-full.txt long form. */
  plainTextBody: string;
}
export interface LlmsCorpus {
  projects: LlmsCorpusProject[];
  posts: LlmsCorpusPost[];
}

/** Strip HTML tags and decode the few entities we emit. Keep it tiny — these
 *  go into a plain-text file, not back into HTML. */
const stripHtmlToText = (html: string): string =>
  html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<\/(p|div|li|h\d|br|tr|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+\n/g, '\n')
    .trim();

export const getLlmsCorpus = (): LlmsCorpus => {
  const projects: LlmsCorpusProject[] = PROJECT_DATA.flatMap((year) =>
    year.projects.map((project) => ({
      id: project.id,
      canonicalId: project.canonicalId,
      title: project.seoTitle ?? project.title,
      description: project.seoDescription ?? project.description,
      url: projectCanonicalUrl(project.canonicalId ?? project.id),
      technologies: project.technologies ?? [],
      serviceTags: project.serviceTags ?? [],
      statHighlights: project.statHighlights ?? [],
      primaryMetric: project.primaryMetricValue,
      datePublished: project.datePublished,
      dateModified: project.dateModified,
      ...(project.caseStudy?.sections?.length ? { caseStudy: project.caseStudy } : {}),
      ...(project.faq?.length ? { faq: project.faq } : {}),
    }))
  );

  const posts: LlmsCorpusPost[] = livePosts.map((post) => {
    const { Component, frontmatter } = post;
    let bodyHtml = '';
    try {
      bodyHtml = renderToStaticMarkup(<Component />);
    } catch (err) {
      bodyHtml = `<p>Body unavailable — read the full post at ${SITE_BASE_URL}/blog/${post.slug}.</p>`;
      console.warn(`[llms] body render failed for ${post.slug}: ${(err as Error).message}`);
    }
    return {
      slug: post.slug,
      title: frontmatter.title,
      description: frontmatter.description,
      url: `${SITE_BASE_URL}/blog/${post.slug}`,
      publishedAt: frontmatter.publishedAt,
      updatedAt: frontmatter.updatedAt,
      tags: frontmatter.tags,
      plainTextBody: stripHtmlToText(bodyHtml),
    };
  });

  return { projects, posts };
};

export const render = async (url: string): Promise<RenderResult> => {
  // Pass 1: resolve all React.lazy boundaries (route + nested demos/MDX) into
  // Fulfilled state via streaming SSR so Pass 2 renders synchronously in-order
  // with zero out-of-order `<div hidden id="S:0">` / `$RC` streaming placeholders.
  const warmupContext: { helmet?: HelmetServerState } = {};
  let streamError: unknown = null;
  const warmupStream = await renderToReadableStream(
    <HelmetProvider context={warmupContext}>
      <StaticRouter location={url}>
        <AppRoutes />
      </StaticRouter>
    </HelmetProvider>,
    {
      onError(error) {
        streamError = error;
      },
    }
  );
  await warmupStream.allReady;
  if (streamError) {
    throw streamError;
  }

  // Pass 2: synchronous renderToString emits clean, inline, document-ordered HTML
  // with matching `<!--$-->...<!--/$-->` Suspense markers for hydrateRoot.
  const helmetContext: { helmet?: HelmetServerState } = {};
  const html = renderToString(
    <HelmetProvider context={helmetContext}>
      <StaticRouter location={url}>
        <AppRoutes />
      </StaticRouter>
    </HelmetProvider>
  );
  const helmet = helmetContext.helmet;

  const headTags = [
    helmet?.title?.toString() ?? '',
    helmet?.meta?.toString() ?? '',
    helmet?.link?.toString() ?? '',
    helmet?.script?.toString() ?? '',
    helmet?.noscript?.toString() ?? '',
  ].join('');

  return { html, headTags };
};
