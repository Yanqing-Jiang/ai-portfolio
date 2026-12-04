// lib/offers.ts
// The three consulting offers, shared by every offer-matched CTA (project
// pages, demos, blog posts). Copy mirrors the landing-page offer cards so a
// visitor sees the same promise wherever they enter. `href` deep-links the
// /consult intake straight into the matching path.

import type { OfferPath } from '../types';

export interface OfferDef {
  path: OfferPath;
  name: string;
  heading: string;
  body: string;
  href: string;
}

export const OFFERS: Record<OfferPath, OfferDef> = {
  enterprise: {
    path: 'enterprise',
    name: 'Enterprise workflow',
    heading: 'Want this on your own workflow?',
    body: 'Cut 90% of the work time with an AI agent workflow — from the database to the delivered PowerPoint or dashboard.',
    href: '/consult?path=enterprise',
  },
  individual: {
    path: 'individual',
    name: 'Personal Agent OS',
    heading: 'Want a personal agent like this?',
    body: 'A personal agent that remembers how you work, or an agent-managed personal website.',
    href: '/consult?path=individual',
  },
  training: {
    path: 'training',
    name: 'Hands on training',
    heading: 'Want your team building like this?',
    body: 'Learn the agentic stack on your own toolset — GitHub Copilot, Claude Code, Codex, Pi, OpenClaw, Hermes.',
    href: '/consult?path=training',
  },
};

export const CONTACT_EMAIL = 'hi@yanqing.app';

// Offer-matched CTA for blog posts: explicit frontmatter `offer` wins;
// otherwise personal-AI posts point at Personal Agent OS, analytics and
// agent-engineering posts at the enterprise workflow offer, and everything
// else (career, philosophy, vibe-coding) at hands-on training.
const ENTERPRISE_TAGS = new Set(['analytics', 'a2ui', 'skills', 'rag', 'evals', 'agents', 'finance']);

export const offerForPost = (fm: { offer?: OfferPath; tags: readonly string[] }): OfferPath => {
  if (fm.offer) return fm.offer;
  if (fm.tags.includes('personal-ai')) return 'individual';
  if (fm.tags.some((t) => ENTERPRISE_TAGS.has(t))) return 'enterprise';
  return 'training';
};
