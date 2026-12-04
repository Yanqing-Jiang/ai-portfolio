import React from 'react';
import { Helmet } from 'react-helmet-async';
import { SITE_BASE_URL, projectOgImage } from '../constants/seo';
import { PROJECT_DATA } from '../constants';
import ProjectExtras from './ProjectExtras';

const SUPREME_METRIC = PROJECT_DATA.flatMap((y) => y.projects).find((p) => p.id === 'supreme-metric');

// One canonical per product: /project/supreme-metric carries the server-
// rendered write-up; this route is an iframe shell around the static film
// (public/embed/supreme-metric, itself noindex). It stays reachable for
// visitors but hands ranking signals to the project page.
const CANONICAL_URL = `${SITE_BASE_URL}/project/supreme-metric`;
const OG_IMAGE = projectOgImage('supreme-metric');
const EMBED_SRC = '/embed/supreme-metric/index.html';
const TITLE = 'Supreme Metric — Governed Metric Topology for Business Questions | Yanqing Jiang';
const DESCRIPTION =
  'A spec and linter that gives every business question one score metric, one owner, and a review before any number ships. Databricks stays the semantic layer; Supreme Metric governs the topology.';

// Component: SupremeMetricPage - mounted at /supreme-metric inside the site shell so
// the header and project menu stay on top. The landing page itself is a set of
// static films under public/embed/supreme-metric (no build step); this route
// frames it full-height in the main content area and owns the page's SEO tags.
// Below the full-height frame, ProjectExtras adds the crawlable facts, FAQ,
// related writing and the consulting CTA (the frame itself is opaque to crawlers).
const SupremeMetricPage: React.FC = () => (
  <>
  <div className="h-full w-full bg-black">
    <Helmet>
      <title>{TITLE}</title>
      <meta name="description" content={DESCRIPTION} />
      <link rel="canonical" href={CANONICAL_URL} />
      <meta property="og:title" content="Supreme Metric — Metric governance for AI agents" />
      <meta property="og:description" content={DESCRIPTION} />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={CANONICAL_URL} />
      <meta property="og:image" content={OG_IMAGE} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content="Supreme Metric — Metric governance for AI agents" />
      <meta name="twitter:description" content={DESCRIPTION} />
      <meta name="twitter:image" content={OG_IMAGE} />
      <meta name="theme-color" content="#000000" />
    </Helmet>
    <iframe
      src={EMBED_SRC}
      title="Supreme Metric"
      className="block h-full w-full border-0"
      allow="fullscreen"
    />
  </div>
  {SUPREME_METRIC && <ProjectExtras project={SUPREME_METRIC} />}
  </>
);

export default SupremeMetricPage;
