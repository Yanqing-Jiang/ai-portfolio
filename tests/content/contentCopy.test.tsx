/**
 * @vitest-environment node
 */
// content-copy branch: case studies, blog TL;DRs, entity bio and the two
// unrouted drafts (/training page, Claude Code for data analysts post).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { HelmetProvider } from 'react-helmet-async';
import { describe, expect, it } from 'vitest';

import ProjectExtras from '@/components/ProjectExtras';
import TrainingPage from '@/components/training/TrainingPage';
import { PROJECT_DATA } from '@/constants';
import { allPosts } from '@/lib/blog/mdx';
import { ENTITY_BIO } from '@/lib/bio';
import type { Project } from '@/types';

const ALL = PROJECT_DATA.flatMap((y) => y.projects);
const byId = (id: string) => ALL.find((p) => p.id === id) as Project;
const html = (node: React.ReactNode, path = '/') =>
  renderToString(
    <HelmetProvider context={{}}>
      <StaticRouter location={path}>{node}</StaticRouter>
    </HelmetProvider>
  );

describe('case studies', () => {
  it('flagship and thin projects all carry a written case study', () => {
    const ids = [
      'llm-invoice-processor', 'agentic-trade-bot', 'next-gen-analytics-sql',
      'ask-my-resume', 'goggins-gpt', 'research-gpt',
      'global-inventory-dashboard', 'time-series-forecasting-pre', 'supplier-review-system',
      'capex-project-tracker', 'engagement-intake-pre',
    ];
    for (const id of ids) {
      const p = byId(id);
      expect(p.caseStudy?.sections.length, id).toBeGreaterThan(0);
      expect(html(<ProjectExtras project={p} />, `/project/${id}`)).toContain('id="case-study"');
    }
  });

  it('trade bot reads as a guardrails lesson, not a returns pitch', () => {
    const p = byId('agentic-trade-bot');
    const text = JSON.stringify(p);
    expect(text).not.toMatch(/jaw-dropping|safeguards triggered|supervised gain/);
    expect(p.caseStudy!.sections.map((s) => s.heading)).toContain('Why did I shut it down?');
  });
});

describe('blog copy', () => {
  it('every published post has a 2-3 line TL;DR', () => {
    for (const post of allPosts) {
      const n = post.frontmatter.tldr?.length ?? 0;
      expect(n, post.slug).toBeGreaterThanOrEqual(2);
      expect(n, post.slug).toBeLessThanOrEqual(3);
    }
  });

  it('the Claude Code for data analysts draft stays unpublished', () => {
    expect(allPosts.some((p) => p.slug === 'claude-code-for-data-analysts')).toBe(false);
  });
});

describe('entity bio and training draft', () => {
  it('bio states the entity, location and they/them pronouns', () => {
    expect(ENTITY_BIO).toMatch(/^Yanqing Jiang is an AI agent system builder in Seattle/);
    expect(ENTITY_BIO).not.toMatch(/\b(he|she|his|her)\b/i);
  });

  it('training page renders but is not routed', () => {
    const out = html(<TrainingPage />);
    expect(out).toContain('Claude Code and Codex training');
    expect(out).toContain('href="/consult?path=training"');
    const app = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf8');
    expect(app).not.toMatch(/TrainingPage|\/training/);
  });
});
