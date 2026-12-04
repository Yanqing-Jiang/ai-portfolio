/**
 * @vitest-environment node
 */
// ProjectExtras is the crawlable lower half of every project page: facts,
// case study, FAQ (+ FAQPage JSON-LD), related writing and the offer CTA.
// Rendered with the SSR renderer so we assert on the prerendered HTML.
import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { HelmetProvider, type HelmetServerState } from 'react-helmet-async';
import { describe, expect, it } from 'vitest';

import ProjectExtras from '@/components/ProjectExtras';
import { PROJECT_DATA } from '@/constants';
import { allPosts } from '@/lib/blog/mdx';
import { offerForPost, OFFERS } from '@/lib/offers';
import type { Project } from '@/types';

const ALL = PROJECT_DATA.flatMap((y) => y.projects);
const byId = (id: string) => ALL.find((p) => p.id === id) as Project;

const render = (project: Project, path = `/project/${project.id}`) => {
  const ctx: { helmet?: HelmetServerState } = {};
  const html = renderToString(
    <HelmetProvider context={ctx}>
      <StaticRouter location={path}>
        <ProjectExtras project={project} />
      </StaticRouter>
    </HelmetProvider>
  );
  return { html, scripts: ctx.helmet?.script?.toString() ?? '' };
};

describe('ProjectExtras', () => {
  it('surfaces the llms-full metrics visibly (decision 7)', () => {
    const p = byId('llm-invoice-processor');
    const { html } = render(p);
    expect(html).toContain('1,000');
    for (const fact of p.statHighlights ?? []) expect(html).toContain(fact.replace(/&/g, '&amp;'));
  });

  it('renders a visible FAQ and FAQPage JSON-LD', () => {
    const p = byId('supreme-metric');
    const { html, scripts } = render(p);
    expect(html).toContain('Does Supreme Metric compute metrics?');
    const ld = [...scripts.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const faq = ld.find((b) => b['@type'] === 'FAQPage');
    expect(faq?.mainEntity).toHaveLength(p.faq!.length);
  });

  it('links to the offer-matched /consult path, mailto, related posts and /blog', () => {
    const p = byId('homer');
    const { html } = render(p);
    expect(html).toContain('href="/consult?path=individual"');
    expect(html).toContain('href="mailto:hi@yanqing.app"');
    expect(html).toContain('href="/blog"');
    expect(html).toContain('href="/homer"'); // primary link to the live console
    for (const slug of p.relatedPosts ?? []) expect(html).toContain(`href="/blog/${slug}"`);
  });

  it('every project has a CTA and every relatedPosts slug exists', () => {
    const slugs = new Set(allPosts.map((p) => p.slug));
    for (const p of ALL) {
      expect(p.cta, p.id).toBeDefined();
      for (const s of p.relatedPosts ?? []) expect(slugs.has(s), `${p.id} → ${s}`).toBe(true);
    }
  });

  it('no project links off-site to the dead jiangyanqing.com portfolio', () => {
    for (const p of ALL) expect(p.link ?? '', p.id).not.toMatch(/jiangyanqing\.com/);
  });
});

describe('blog offers', () => {
  it('maps posts to the matching offer', () => {
    expect(offerForPost({ tags: ['personal-ai', 'agents'] })).toBe('individual');
    expect(offerForPost({ tags: ['analytics'] })).toBe('enterprise');
    expect(offerForPost({ tags: ['career', 'philosophy'] })).toBe('training');
    expect(offerForPost({ offer: 'training', tags: ['analytics'] })).toBe('training');
    expect(OFFERS.enterprise.href).toBe('/consult?path=enterprise');
  });

  it('blog titles ≤ 60 and descriptions ≤ 160 characters', () => {
    for (const post of allPosts) {
      expect(post.frontmatter.title.length, post.slug).toBeLessThanOrEqual(60);
      expect(post.frontmatter.description.length, post.slug).toBeLessThanOrEqual(160);
    }
  });
});
