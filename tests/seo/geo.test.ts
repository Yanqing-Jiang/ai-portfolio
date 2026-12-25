/**
 * @vitest-environment node
 */
// GEO regression suite — Phase G of the ai-portfolio refactor.
// These tests lock in the structural guarantees that drive AI citation:
//   (1) every prerenderable route shows up in the sitemap entries
//   (2) ProjectHelmet + BlogHelmet each emit exactly one canonical head shape
//   (3) the JSON-LD blocks parse and carry the expected schema.org shapes
//   (4) (post-build) dist/llms-full.txt sits in the 30-60KB sweet spot and
//       contains every project + non-draft post slug
//
// Env is `node` (not jsdom) so react-helmet-async stays in SSR mode and
// FilledContext is populated — under jsdom Helmet detects a DOM and emits
// to document.head instead. Tests (1)-(3) are pure SSR imports; test (4)
// opportunistically reads dist/ if it exists (post `npm run build`) and
// skips otherwise so `npm run test` works pre-build in CI.

import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { HelmetProvider, type HelmetServerState } from 'react-helmet-async';

import { PROJECT_DATA } from '../../constants';
import { allPosts, allTags } from '../../lib/blog/mdx';
import { DEFAULT_SAME_AS, PERSON_ID, PROJECT_CANONICAL_PATHS, SITE_BASE_URL, projectCanonicalUrl } from '../../constants/seo';
import {
  buildArticleSchema,
  buildLandingSchemas,
  buildPersonSchema,
  buildProfessionalServiceSchema,
} from '../../constants/structuredData';
import {
  MERGED_POST_SLUGS,
  NON_SITEMAP_ROUTES,
  getRoutes,
  getSitemapEntries,
  getLlmsCorpus,
} from '../../ssr/entry-server';
import { ProjectHelmet } from '../../components/ProjectHelmet';
import BlogHelmet from '../../components/blog/BlogHelmet';
// @ts-ignore — plain ESM build helpers tested directly
import { buildAiProjectsJson, formatProjectSection } from '../../scripts/generate-llms.mjs';
// @ts-ignore — plain ESM build helper tested directly
import { computeLastBuildDate } from '../../scripts/generate-rss.mjs';

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DIST_DIR = path.join(REPO_ROOT, 'dist');
const DIST_LLMS_TXT = path.join(DIST_DIR, 'llms.txt');
const DIST_LLMS_FULL = path.join(DIST_DIR, 'llms-full.txt');
const DIST_AI_PROJECTS = path.join(DIST_DIR, 'ai-projects.json');

// --------------------------------------------------------------------------
// 1. Sitemap completeness
// --------------------------------------------------------------------------
describe('sitemap completeness', () => {
  it('contains every prerenderable route except NON_SITEMAP_ROUTES', () => {
    const { pages, projects } = getSitemapEntries();
    const sitemapLocs = new Set([...pages, ...projects].map((entry) => entry.loc));

    // Tag facets, noindex pages and non-canonical duplicates are excluded;
    // every other route in getRoutes() must show up.
    const prerenderable = getRoutes().filter((r) => !NON_SITEMAP_ROUTES.has(r));

    for (const route of prerenderable) {
      const fullUrl = route === '/' ? `${SITE_BASE_URL}/` : `${SITE_BASE_URL}${route}`;
      expect(sitemapLocs, `route missing from sitemap: ${route}`).toContain(fullUrl);
    }
  });

  it('does not include /blog/tag/* facet pages in sitemap', () => {
    const { pages, projects } = getSitemapEntries();
    const locs = [...pages, ...projects].map((e) => e.loc);
    const tagged = locs.filter((l) => l.includes('/blog/tag/'));
    expect(tagged).toEqual([]);
  });

  it('emits one sitemap entry per project (no canonicalId collisions accidentally splitting)', () => {
    const { projects } = getSitemapEntries();
    const withOwnPage = PROJECT_DATA.flatMap((y) => y.projects).filter((p) => !PROJECT_CANONICAL_PATHS[p.id]);
    expect(projects.length).toBe(withOwnPage.length);
  });

  it('301s every merged post (frontmatter canonical elsewhere) in public/_redirects', () => {
    const redirects = readFileSync(path.join(REPO_ROOT, 'public', '_redirects'), 'utf-8');
    for (const slug of MERGED_POST_SLUGS) {
      expect(redirects, `missing 301 for merged post ${slug}`).toMatch(
        new RegExp(`^/blog/${slug}\\s+\\S+\\s+301$`, 'm')
      );
      expect(getRoutes()).not.toContain(`/blog/${slug}`);
    }
  });

  it('never lists a URL twice, a trailing-slash URL, or a redirected /project/<id>', () => {
    const { pages, projects } = getSitemapEntries();
    const locs = [...pages, ...projects].map((e) => e.loc);
    expect(new Set(locs).size).toBe(locs.length);
    for (const loc of locs) {
      if (loc !== `${SITE_BASE_URL}/`) expect(loc.endsWith('/'), loc).toBe(false);
    }
    for (const id of Object.keys(PROJECT_CANONICAL_PATHS)) {
      expect(locs).not.toContain(`${SITE_BASE_URL}/project/${id}`);
      expect(getRoutes()).not.toContain(`/project/${id}`);
    }
  });
});

// --------------------------------------------------------------------------
// 2. Helmet injection per page type
// --------------------------------------------------------------------------
function renderHelmet(node: React.ReactNode) {
  const helmetContext: { helmet?: HelmetServerState } = {};
  renderToString(
    React.createElement(HelmetProvider, { context: helmetContext }, node)
  );
  return helmetContext.helmet;
}

describe('Helmet injection — project pages', () => {
  const sampleProject = PROJECT_DATA[0].projects[0];

  it('renders exactly one title and one description', () => {
    const helmet = renderHelmet(React.createElement(ProjectHelmet, { project: sampleProject }));
    const titleHtml = helmet?.title?.toString() ?? '';
    const metaHtml = helmet?.meta?.toString() ?? '';
    expect(titleHtml.match(/<title/g)?.length ?? 0).toBe(1);
    // description appears once as name= meta tag
    const descMatches = metaHtml.match(/name="description"/g) ?? [];
    expect(descMatches.length).toBe(1);
  });

  it('emits a canonical link pointing at the project URL', () => {
    const helmet = renderHelmet(React.createElement(ProjectHelmet, { project: sampleProject }));
    const linkHtml = helmet?.link?.toString() ?? '';
    const slug = sampleProject.canonicalId ?? sampleProject.id;
    expect(linkHtml).toContain(`rel="canonical"`);
    expect(linkHtml).toContain(projectCanonicalUrl(slug));
  });

  it('emits Article + Breadcrumb JSON-LD and no SoftwareApplication', () => {
    const helmet = renderHelmet(React.createElement(ProjectHelmet, { project: sampleProject }));
    const scriptHtml = helmet?.script?.toString() ?? '';
    const ldBlocks = scriptHtml.match(/application\/ld\+json/g) ?? [];
    expect(ldBlocks.length).toBeGreaterThanOrEqual(2);
    expect(scriptHtml).not.toContain('SoftwareApplication');
  });
});

describe('Helmet injection — blog pages', () => {
  const samplePost = allPosts[0];

  it('renders exactly one title and one canonical', () => {
    const helmet = renderHelmet(React.createElement(BlogHelmet, { post: samplePost }));
    const titleHtml = helmet?.title?.toString() ?? '';
    const linkHtml = helmet?.link?.toString() ?? '';
    expect(titleHtml.match(/<title/g)?.length ?? 0).toBe(1);
    expect((linkHtml.match(/rel="canonical"/g) ?? []).length).toBe(1);
  });

  it('emits at least 2 JSON-LD blocks (Article + Breadcrumb)', () => {
    const helmet = renderHelmet(React.createElement(BlogHelmet, { post: samplePost }));
    const scriptHtml = helmet?.script?.toString() ?? '';
    const ldBlocks = scriptHtml.match(/application\/ld\+json/g) ?? [];
    expect(ldBlocks.length).toBeGreaterThanOrEqual(2);
  });
});

// --------------------------------------------------------------------------
// 3. JSON-LD shape validity
// --------------------------------------------------------------------------
function extractJsonLdBlocks(html: string): unknown[] {
  // Helmet emits <script data-rh="true" type="application/ld+json">...</script>.
  const re = /<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g;
  const blocks: unknown[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    blocks.push(JSON.parse(match[1]));
  }
  return blocks;
}

describe('JSON-LD shape validity', () => {
  const allowedTypes = new Set([
    'Article',
    'SoftwareApplication',
    'SoftwareSourceCode',
    'BreadcrumbList',
    'FAQPage',
    'Person',
  ]);

  it('every project page LD block parses + uses schema.org with an allowed @type', () => {
    const sampleProject = PROJECT_DATA[0].projects[0];
    const helmet = renderHelmet(React.createElement(ProjectHelmet, { project: sampleProject }));
    const scriptHtml = helmet?.script?.toString() ?? '';
    const blocks = extractJsonLdBlocks(scriptHtml) as Array<Record<string, unknown>>;
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    for (const b of blocks) {
      expect(b['@context']).toBe('https://schema.org');
      expect(allowedTypes.has(String(b['@type']))).toBe(true);
    }
  });

  it('uses zoned video publication times only on projects that show the video', () => {
    const projects = PROJECT_DATA.flatMap((year) => year.projects);
    const withVideo = projects.filter((p) => p.videoUrl);
    expect(withVideo.length).toBeGreaterThan(0);
    for (const project of withVideo) {
      const { video, datePublished } = buildArticleSchema(project);
      expect(datePublished).toBe(project.datePublished);
      if (['fortune-agent', 'next-gen-analytics-agent'].includes(project.id)) {
        expect(video, project.id).toBeUndefined();
        continue;
      }
      expect(video?.['@type'], project.id).toBe('VideoObject');
      expect(video?.uploadDate, project.id).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/
      );
      expect(Date.parse(video!.uploadDate)).toBeLessThanOrEqual(Date.now());
      expect(video?.contentUrl).toMatch(/^https:\/\//);
      expect(video?.thumbnailUrl).toMatch(/^https:\/\//);
    }
  });

  it('keeps project sitemap dates consistent with the article and its video', () => {
    const { projects } = getSitemapEntries();
    for (const project of PROJECT_DATA.flatMap((year) => year.projects)) {
      if (PROJECT_CANONICAL_PATHS[project.id]) continue;
      const article = buildArticleSchema(project);
      const entry = projects.find((item) => item.loc === article.url);
      expect(entry?.lastModified, project.id).toBe(new Date(article.dateModified).toISOString());
      if (article.video) {
        const uploaded = new Date(article.video.uploadDate).toISOString().slice(0, 10);
        expect(entry!.lastModified!.slice(0, 10) >= uploaded, project.id).toBe(true);
      }
    }
  });

  it('Article schema uses ImageObject array for multi-modal lift (Phase C)', () => {
    const sampleProject = PROJECT_DATA[0].projects[0];
    const helmet = renderHelmet(React.createElement(ProjectHelmet, { project: sampleProject }));
    const blocks = extractJsonLdBlocks(helmet?.script?.toString() ?? '') as Array<Record<string, any>>;
    const article = blocks.find((b) => b['@type'] === 'Article');
    expect(article).toBeTruthy();
    expect(Array.isArray(article!.image)).toBe(true);
    expect(article!.image[0]['@type']).toBe('ImageObject');
    expect(article!.image[0].width).toBe(1200);
    expect(article!.image[0].height).toBe(630);
  });

  it('Article.about uses Thing-typed nodes (entity-graph density)', () => {
    // Find a project that has serviceTags (which we fall back to for about)
    const projectWithTags = PROJECT_DATA.flatMap((y) => y.projects).find(
      (p) => (p.serviceTags?.length ?? 0) > 0
    );
    if (!projectWithTags) return;
    const helmet = renderHelmet(React.createElement(ProjectHelmet, { project: projectWithTags }));
    const blocks = extractJsonLdBlocks(helmet?.script?.toString() ?? '') as Array<Record<string, any>>;
    const article = blocks.find((b) => b['@type'] === 'Article');
    expect(Array.isArray(article!.about)).toBe(true);
    expect(article!.about[0]['@type']).toBe('Thing');
    expect(typeof article!.about[0].name).toBe('string');
  });

  it('blog post schema includes Article with required fields', () => {
    const samplePost = allPosts[0];
    const helmet = renderHelmet(React.createElement(BlogHelmet, { post: samplePost }));
    const blocks = extractJsonLdBlocks(helmet?.script?.toString() ?? '') as Array<Record<string, any>>;
    const article = blocks.find((b) => b['@type'] === 'Article');
    expect(article).toBeTruthy();
    expect(article!.headline).toBe(samplePost.frontmatter.title);
    expect(article!.url).toBe(`${SITE_BASE_URL}/blog/${samplePost.slug}`);
    expect(article!.mainEntityOfPage['@id']).toBe(`${SITE_BASE_URL}/blog/${samplePost.slug}`);
    expect(JSON.stringify(article)).not.toContain('medium.com/@yanqing_j/');
    expect(article!.author['@id']).toBe(PERSON_ID);
  });
});

describe('entity + site-level schema', () => {
  it('Person: one @id, the shared sameAs list, P&G as current employer only', () => {
    const person = buildPersonSchema() as Record<string, any>;
    expect(person['@id']).toBe(PERSON_ID);
    expect(person.sameAs).toEqual(DEFAULT_SAME_AS);
    expect(person.worksFor.name).toBe('Procter & Gamble');
    expect(person.alumniOf).toBeUndefined();
    const linkedIn = DEFAULT_SAME_AS.filter((u) => u.includes('linkedin.com'));
    expect(linkedIn).toEqual(['https://www.linkedin.com/in/jiangyanqing/']);
  });

  it('home schemas carry no Dataset and no SearchAction', () => {
    const json = JSON.stringify(buildLandingSchemas(PROJECT_DATA.flatMap((y) => y.projects), []));
    expect(json).not.toContain('"Dataset"');
    expect(json).not.toContain('SearchAction');
  });

  it('/consult ProfessionalService is provided by the Person @id', () => {
    const svc = buildProfessionalServiceSchema() as Record<string, any>;
    expect(svc['@type']).toBe('ProfessionalService');
    expect(svc.provider['@id']).toBe(PERSON_ID);
    expect(svc.url).toBe(`${SITE_BASE_URL}/consult`);
  });
});

// --------------------------------------------------------------------------
// 4. llms-full.txt completeness (Phase B) — only when dist/ exists
// --------------------------------------------------------------------------
describe('llms-full.txt build artifact', () => {
  const skipIfNoDist = existsSync(DIST_LLMS_FULL) ? it : it.skip;

  skipIfNoDist('sits in the 30-60KB sweet spot', () => {
    const stats = readFileSync(DIST_LLMS_FULL, 'utf-8');
    const bytes = Buffer.byteLength(stats);
    // Mintlify-derived target. Allow a 25-80KB tolerance band so the test
    // is informative without being brittle when posts grow modestly.
    expect(bytes).toBeGreaterThan(25_000);
    expect(bytes).toBeLessThan(80_000);
  });

  skipIfNoDist('mentions every project (by canonical URL)', () => {
    const body = readFileSync(DIST_LLMS_FULL, 'utf-8');
    const corpus = getLlmsCorpus();
    for (const p of corpus.projects) {
      expect(body, `project missing in llms-full.txt: ${p.id}`).toContain(p.url);
    }
  });

  skipIfNoDist('mentions every non-draft blog post (by URL)', () => {
    const body = readFileSync(DIST_LLMS_FULL, 'utf-8');
    const corpus = getLlmsCorpus();
    for (const post of corpus.posts) {
      expect(body, `post missing in llms-full.txt: ${post.slug}`).toContain(post.url);
    }
  });

  skipIfNoDist('llms.txt has no non-canonical URLs and includes canonical supreme-metric', () => {
    const shortBody = readFileSync(DIST_LLMS_TXT, 'utf-8');
    expect(shortBody).toContain(`${SITE_BASE_URL}/supreme-metric`);
    expect(shortBody).not.toContain(`${SITE_BASE_URL}/project/supreme-metric`);
  });

  skipIfNoDist('llms-full.txt and ai-projects.json include FAQ entries when present', () => {
    const fullBody = readFileSync(DIST_LLMS_FULL, 'utf-8');
    const projectsJson = JSON.parse(readFileSync(DIST_AI_PROJECTS, 'utf-8')) as Array<Record<string, any>>;
    const homer = projectsJson.find((p) => p.id === 'homer');
    expect(Array.isArray(homer?.faq)).toBe(true);
    expect(homer!.faq.length).toBeGreaterThanOrEqual(3);
    expect(fullBody).toContain('**FAQ:**');
    expect(fullBody).toContain('Does Supreme Metric compute metrics?');
  });
});

describe('machine-readable feed generators', () => {
  it('formats caseStudy and faq into llms-full.txt and ai-projects.json', () => {
    const sample = {
      id: 'sample-project',
      title: 'Sample Project',
      description: 'Short description.',
      url: `${SITE_BASE_URL}/project/sample-project`,
      technologies: ['TypeScript'],
      serviceTags: ['AI Agents'],
      statHighlights: ['Verified highlight'],
      caseStudy: {
        summary: 'Executive summary line.',
        sections: [{ heading: 'Problem', paragraphs: ['Manual process'], bullets: ['Bullet A'] }],
      },
      faq: [{ question: 'How does it work?', answer: 'Deterministically.' }],
    };
    const md = formatProjectSection(sample, true);
    expect(md).toContain('**Case study:**');
    expect(md).toContain('Executive summary line.');
    expect(md).toContain('### Problem');
    expect(md).toContain('- Bullet A');
    expect(md).toContain('**FAQ:**');
    expect(md).toContain('**How does it work?** Deterministically.');

    const json = buildAiProjectsJson({ projects: [sample, sample] });
    expect(json).toHaveLength(1);
    expect(json[0].caseStudy).toEqual(sample.caseStudy);
    expect(json[0].faq).toEqual(sample.faq);
  });

  it('RSS computeLastBuildDate picks the newest updatedAt or publishedAt across all entries', () => {
    const result = computeLastBuildDate([
      { publishedAt: '2026-04-30' },
      { publishedAt: '2025-12-12', updatedAt: '2026-12-05' },
    ]);
    expect(result).toBe(new Date('2026-12-05').toISOString());
  });
});

// Force a no-op import so allTags participates in the type graph (silences
// "imported but never used" linters if they get enabled later).
void allTags;
