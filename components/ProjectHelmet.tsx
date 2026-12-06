// Function: ProjectHelmet — called from ProjectView, GenerativeUIPage, and any project route to emit canonical SEO tags; invokes buildArticleSchema/buildBreadcrumbList plus Open Graph/Twitter meta; exists to keep project metadata consistent for prerender, sitemaps, and social previews.
// Helper: truncate — trims meta descriptions to safe lengths for SERP/OG tags; used inside ProjectHelmet.
// Phase C — `toAbsoluteUrl` now imported from constants/structuredData (was duplicated here);
// consolidation per refactor discipline (net-negative diff, single source of truth).

import React, { useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import type { Project } from '../types';
import {
  DEFAULT_THEME_COLOR,
  DEFAULT_TWITTER_HANDLE,
  LANDING_SEO,
  SITE_BASE_URL,
  SITE_NAME,
  projectCanonicalUrl,
  projectOgImage,
} from '../constants/seo';
import {
  buildArticleSchema,
  buildBreadcrumbList,
  buildSoftwareSchema,
  projectDates,
} from '../constants/structuredData';

interface ProjectHelmetProps {
  project: Project;
}

const truncate = (value: string, maxLength = 160) => {
  if (!value) return '';
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 3).trimEnd()}...`;
};

const LIVE_DEMO_API_PROJECTS = new Set([
  'next-gen-analytics-agent',
  'conversational-analytics',
  'agent-to-ui',
  'linkedin-photo',
  'fortune-agent',
]);

export const ProjectHelmet: React.FC<ProjectHelmetProps> = ({ project }) => {
  const canonicalSlug = project.canonicalId ?? project.id;
  const title = project.seoTitle ?? `${project.title} - ${SITE_NAME}`;
  const description = truncate(project.seoDescription ?? project.description);
  const keywords = project.seoKeywords?.length ? project.seoKeywords : project.technologies;
  const keywordList = keywords?.join(', ');
  // Static 1200x630 card (public/og/<id>.jpg); project covers are often
  // multi-MB GIFs that social platforms reject as previews.
  const image = projectOgImage(canonicalSlug);
  const canonicalUrl = projectCanonicalUrl(canonicalSlug);
  const { datePublished, dateModified } = projectDates(project);
  const serviceTags = project.serviceTags ?? [];
  const robotsContent = project.noindex ? 'noindex, nofollow' : 'index, follow';
  const breadcrumbSchema = useMemo(
    () =>
      buildBreadcrumbList([
        { name: 'Home', url: `${SITE_BASE_URL}/` },
        { name: project.title, url: canonicalUrl },
      ]),
    [project.title, canonicalUrl]
  );
  const articleSchema = useMemo(() => buildArticleSchema(project), [project]);
  const softwareSchema = useMemo(() => buildSoftwareSchema(project), [project]);
  const imageType = image.endsWith('.png') ? 'image/png' : 'image/jpeg';

  return (
    <Helmet>
      <title>{title}</title>
      {description && <meta name="description" content={description} />}
      {keywordList && <meta name="keywords" content={keywordList} />}
      <meta name="author" content={LANDING_SEO.author} />
      <meta name="subject" content={LANDING_SEO.subject} />
      <meta name="robots" content={robotsContent} />
      <meta name="theme-color" content={DEFAULT_THEME_COLOR} />

      <link rel="canonical" href={canonicalUrl} />
      {LIVE_DEMO_API_PROJECTS.has(project.id) && (
        <link rel="preconnect" href="https://portfolio-api.yanqing.app" crossOrigin="anonymous" />
      )}

      <meta property="og:type" content="article" />
      <meta property="og:title" content={title} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:locale" content={LANDING_SEO.locale} />
      <meta property="og:updated_time" content={dateModified} />
      <meta property="og:image" content={image} />
      <meta property="og:image:secure_url" content={image} />
      <meta property="og:image:type" content={imageType} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={`${project.title} - AI systems project by Yanqing Jiang`} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content={DEFAULT_TWITTER_HANDLE} />
      <meta name="twitter:creator" content={DEFAULT_TWITTER_HANDLE} />
      <meta name="twitter:title" content={title} />
      {description && <meta name="twitter:description" content={description} />}
      <meta name="twitter:image" content={image} />
      <meta
        name="twitter:image:alt"
        content={`${project.title} - AI systems and analytics automation showcase`}
      />

      <meta property="article:author" content={LANDING_SEO.author} />
      <meta property="article:published_time" content={datePublished} />
      <meta property="article:modified_time" content={dateModified} />
      {serviceTags?.map((tag) => (
        <meta key={`article-tag-${tag}`} property="article:tag" content={tag} />
      ))}

      <script type="application/ld+json">{JSON.stringify(articleSchema)}</script>
      {softwareSchema && <script type="application/ld+json">{JSON.stringify(softwareSchema)}</script>}
      <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>
    </Helmet>
  );
};

export default ProjectHelmet;
