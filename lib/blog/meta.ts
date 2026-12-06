// lib/blog/meta.ts
// Lightweight metadata-only blog index (never bundles MDX bodies or Shiki ASTs)
// plus lazy per-post MDX component loader for BlogPostPage.

import React, { type ComponentType } from 'react';
import type { BlogFrontmatter, BlogTag } from '../../content/blog/_schema';
import { isValidFrontmatter } from '../../content/blog/_schema';

const WORDS_PER_MINUTE = 220;
function estimateReading(text: string): { words: number; minutes: number } {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return { words, minutes: words / WORDS_PER_MINUTE };
}

export interface BlogPostMeta {
  slug: string;
  frontmatter: BlogFrontmatter;
  /** Estimated read time in minutes (rounded up, min 1). */
  readingMinutes: number;
  /** Raw word count (used for OG cards). */
  wordCount: number;
}

interface MetaModule {
  frontmatter?: unknown;
}

interface RawMdxModule {
  default: ComponentType<Record<string, unknown>>;
  frontmatter?: unknown;
}

const metaModules = import.meta.glob<MetaModule>('/content/blog/*.mdx', {
  eager: true,
  query: '?meta',
});

const mdxLoaders = import.meta.glob<RawMdxModule>('/content/blog/*.mdx');

const slugToPath = new Map<string, string>();

/** Return metadata for all non-draft posts, newest first. */
export const allPostsMeta: BlogPostMeta[] = Object.entries(metaModules)
  .map(([path, mod]) => {
    if (!isValidFrontmatter(mod.frontmatter)) {
      console.warn(`[blog] invalid frontmatter in ${path}`);
      return null;
    }
    const fm = mod.frontmatter;
    const slugFromPath = path.split('/').pop()!.replace(/\.mdx$/, '');
    if (fm.slug !== slugFromPath) {
      console.warn(`[blog] frontmatter.slug "${fm.slug}" does not match filename "${slugFromPath}" in ${path}`);
    }
    slugToPath.set(fm.slug, path);

    let wordCount = fm.wordCount;
    let readingMinutes = fm.readingMinutes;
    if (typeof wordCount !== 'number' || typeof readingMinutes !== 'number') {
      const synth = fm.description.repeat(20);
      const stats = estimateReading(synth);
      wordCount = wordCount ?? stats.words;
      readingMinutes = readingMinutes ?? Math.max(1, Math.ceil(stats.minutes));
    }
    return {
      slug: fm.slug,
      frontmatter: fm,
      readingMinutes,
      wordCount,
    } satisfies BlogPostMeta;
  })
  .filter((p): p is BlogPostMeta => p !== null && !p.frontmatter.draft)
  .sort(
    (a, b) => new Date(b.frontmatter.publishedAt).getTime() - new Date(a.frontmatter.publishedAt).getTime()
  );

export const isMergedPost = (post: BlogPostMeta): boolean =>
  Boolean(post.frontmatter.canonical) && !post.frontmatter.canonical!.replace(/\/$/, '').endsWith(`/blog/${post.slug}`);

/** Posts that may be listed and linked: published and not merged/redirected. */
export const listedPosts: BlogPostMeta[] = allPostsMeta.filter((p) => !isMergedPost(p));

/** Find post metadata by slug. */
export function getPostMetaBySlug(slug: string): BlogPostMeta | undefined {
  return allPostsMeta.find((p) => p.slug === slug);
}

const lazyComponentCache = new Map<
  string,
  React.LazyExoticComponent<ComponentType<Record<string, unknown>>>
>();

/** Load a single post's MDX component lazily (cached per slug for stable React identity). */
export function getLazyPostComponent(
  slug: string
): React.LazyExoticComponent<ComponentType<Record<string, unknown>>> | undefined {
  const cached = lazyComponentCache.get(slug);
  if (cached) return cached;
  const path = slugToPath.get(slug) ?? `/content/blog/${slug}.mdx`;
  const loader = mdxLoaders[path];
  if (!loader) return undefined;
  const LazyComp = React.lazy(() => loader().then((m) => ({ default: m.default })));
  lazyComponentCache.set(slug, LazyComp);
  return LazyComp;
}

/** Prefetch a single post's MDX body chunk on hover/focus. */
export function prefetchPostBody(slug: string): void {
  const path = slugToPath.get(slug) ?? `/content/blog/${slug}.mdx`;
  const loader = mdxLoaders[path];
  if (loader) {
    loader().catch(() => {});
  }
}

/** Up to N related posts, ranked by tag overlap, excluding the current slug. */
export function getRelatedPosts(currentSlug: string, limit = 3): BlogPostMeta[] {
  const current = getPostMetaBySlug(currentSlug);
  if (!current) return listedPosts.slice(0, limit);
  const currentTags = new Set(current.frontmatter.tags);
  return listedPosts
    .filter((p) => p.slug !== currentSlug)
    .map((p) => ({
      post: p,
      overlap: p.frontmatter.tags.filter((t) => currentTags.has(t)).length,
    }))
    .sort(
      (a, b) =>
        b.overlap - a.overlap ||
        new Date(b.post.frontmatter.publishedAt).getTime() - new Date(a.post.frontmatter.publishedAt).getTime()
    )
    .slice(0, limit)
    .map((entry) => entry.post);
}

/** All unique tags in use, sorted alphabetically. */
export const allTags: BlogTag[] = Array.from(
  new Set(listedPosts.flatMap((p) => p.frontmatter.tags))
).sort() as BlogTag[];

/** Year theme accent (matches LandingPageFlow.tsx YEAR_THEMES). */
export function getYearAccent(year: number): { hex: string; rgba: string; label: string } {
  switch (year) {
    case 2026:
      return { hex: '#fb923c', rgba: 'rgba(251,146,60,0.6)', label: 'orange-400' };
    case 2025:
      return { hex: '#22d3ee', rgba: 'rgba(34,211,238,0.6)', label: 'cyan-400' };
    case 2024:
      return { hex: '#34d399', rgba: 'rgba(52,211,153,0.6)', label: 'emerald-400' };
    default:
      return { hex: '#38bdf8', rgba: 'rgba(56,189,248,0.6)', label: 'sky-400' };
  }
}

/** Format a date as "Apr 15, 2026" for display. */
export function formatPostDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** Format a date as "Apr 15" (no year) for compact metadata. */
export function formatPostDateShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
