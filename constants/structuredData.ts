import type { Project } from '../types';
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_SAME_AS,
  LANDING_SEO,
  LANDING_SERVICE_SUMMARY,
  PERSON_ID,
  PERSON_REF,
  SITE_BASE_URL,
  SITE_NAME,
  projectCanonicalUrl,
  projectOgImage,
} from './seo';

export interface ServiceDefinition {
  name: string;
  description: string;
  serviceType?: string;
  keywords?: string[];
  areaServed?: string;
  // Set only where a price is actually published on the site (the free intro
  // call). Omitted => the Offer carries no price claim.
  price?: string;
  priceCurrency?: string;
}

export interface NavigationDefinition {
  name: string;
  url: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

const replaceFancyQuotes = (value: string) =>
  value
    .replace(/[\u2018\u2019\u2032\u2035]/g, "'")
    .replace(/[\u201C\u201D\u2033\u2036]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...');

// Phase C — exported so components (ProjectHelmet, future BlogHelmet utils)
// can reuse instead of duplicating. Net-negative diff per refactor discipline.
export const sanitizeText = (value?: string) => {
  if (!value) return '';
  const normalized = replaceFancyQuotes(value).replace(/[^\x09\x0A\x0D\x20-\x7E]/g, ' ');
  return normalized.replace(/\s+/g, ' ').trim();
};

export const sanitizeStringList = (values?: string[]) =>
  values?.map((item) => sanitizeText(item)).filter(Boolean) ?? [];

export const toAbsoluteUrl = (value?: string) => {
  if (!value || !value.trim()) return undefined;
  try {
    return new URL(value, SITE_BASE_URL).toString();
  } catch {
    return value;
  }
};

// Phase C — emit a Thing list (entity graph density) instead of bare strings.
// schema.org accepts strings on Article.about/mentions, but AI Overviews show
// stronger entity-recognition signals when given typed Thing nodes.
const toThingList = (values?: string[]) =>
  sanitizeStringList(values).map((name) => ({ '@type': 'Thing', name }));

// Published/modified dates for a project. Modified never precedes published
// (Supreme Metric used to emit modified 2026-07-24 < published 2026-09-11
// because modified fell back to LANDING_SEO.updatedTime).
export const projectDates = (project: Project) => {
  const datePublished = project.datePublished ?? LANDING_SEO.updatedTime;
  const candidate = project.dateModified ?? datePublished;
  const dateModified =
    new Date(candidate).getTime() >= new Date(datePublished).getTime() ? candidate : datePublished;
  return { datePublished, dateModified };
};

// Author/creator/publisher reference: the @id ties it to the one Person node;
// name + url keep it valid for consumers that do not resolve @id.
const personRef = () => ({
  '@type': 'Person',
  ...PERSON_REF,
  name: sanitizeText(LANDING_SEO.author),
  url: SITE_BASE_URL,
});

export const buildWebsiteSchema = (projects: Project[]) => {
  const seenSlugs = new Set<string>();
  const projectPages = projects.reduce((pages, project) => {
    const slug = project.canonicalId ?? project.id;
    if (seenSlugs.has(slug)) {
      return pages;
    }
    seenSlugs.add(slug);
    pages.push({
      '@type': 'WebPage',
      name: sanitizeText(project.seoTitle ?? project.title),
      url: projectCanonicalUrl(slug),
      ...projectDates(project),
      position: pages.length + 1,
    });
    return pages;
  }, [] as any[]);

  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_BASE_URL}/#website`,
    name: SITE_NAME,
    url: `${SITE_BASE_URL}/`,
    description: sanitizeText(LANDING_SEO.description),
    inLanguage: 'en',
    // No SearchAction: the site has no search, and Google retired the
    // sitelinks search box in Nov 2024.
    publisher: personRef(),
    hasPart: projectPages,
  };
};

export const buildServiceCatalogSchema = (services: ServiceDefinition[] = LANDING_SERVICE_SUMMARY) => ({
  '@context': 'https://schema.org',
  '@type': 'OfferCatalog',
  name: 'AI agent systems, workflow automation, and agentic-stack training',
  url: SITE_BASE_URL,
  provider: personRef(),
  itemListElement: services.map((service, index) => ({
    '@type': 'Offer',
    position: index + 1,
    ...(service.price !== undefined
      ? { price: service.price, priceCurrency: service.priceCurrency ?? 'USD', url: `${SITE_BASE_URL}/consult` }
      : {}),
    itemOffered: {
      '@type': 'Service',
      name: sanitizeText(service.name),
      description: sanitizeText(service.description),
      serviceType: sanitizeText(service.serviceType ?? service.name),
      keywords: sanitizeStringList(service.keywords),
      areaServed: service.areaServed ?? 'Global',
      provider: PERSON_REF,
    },
  })),
});

export const buildSiteNavigationSchema = (routes: NavigationDefinition[]) => ({
  '@context': 'https://schema.org',
  '@type': 'SiteNavigationElement',
  name: sanitizeText(SITE_NAME),
  hasPart: routes.map((route) => ({
    '@type': 'SiteNavigationElement',
    name: sanitizeText(route.name),
    url: route.url,
  })),
});

export const buildBreadcrumbList = (items: NavigationDefinition[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: sanitizeText(item.name),
    item: item.url,
  })),
});

export const buildFaqSchema = (items: FaqItem[] = []) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map((item) => ({
    '@type': 'Question',
    name: sanitizeText(item.question),
    acceptedAnswer: {
      '@type': 'Answer',
      text: sanitizeText(item.answer),
    },
  })),
});

const ensureDescription = (project: Project) => {
  if (project.seoDescription) return project.seoDescription;
  const description = project.description?.trim();
  if (description) return description.length > 320 ? `${description.slice(0, 317)}...` : description;
  return LANDING_SEO.description;
};

// Function: buildPersonSchema — the single Person entity (stable @id) for the
// whole site. Emitted on home and /homer; every other author/creator/publisher
// field references PERSON_ID. sameAs comes only from DEFAULT_SAME_AS.
// Employment: Senior Advanced Analytics Manager at P&G is the CURRENT role
// (data/llms-prelude.md; owner decision 8, 2026-12-04), so P&G is worksFor
// only — the earlier alumniOf: P&G contradicted it.
export const buildPersonSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'Person',
  '@id': PERSON_ID,
  name: sanitizeText(LANDING_SEO.author),
  jobTitle: 'AI Agent System Builder',
  description:
    'AI Agent System Builder. Builds enterprise agent workflows for margin analysis and automated reporting, personal agent systems with durable memory, and hands-on training on the agentic stack (Claude Code, Codex, Copilot). Covers the full AI service stack on Azure, GCP and AWS. Senior Advanced Analytics Manager at P&G.',
  url: `${SITE_BASE_URL}/`,
  image: DEFAULT_OG_IMAGE,
  sameAs: DEFAULT_SAME_AS,
  homeLocation: {
    '@type': 'Place',
    name: 'Seattle, WA',
  },
  worksFor: {
    '@type': 'Organization',
    name: 'Procter & Gamble',
    url: 'https://us.pg.com/',
  },
  hasOccupation: [
    {
      '@type': 'Occupation',
      name: 'Senior Advanced Analytics Manager',
      occupationLocation: { '@type': 'City', name: 'Seattle' },
    },
    {
      '@type': 'Occupation',
      name: 'AI Agent System Builder',
    },
  ],
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'sales',
    email: 'hi@yanqing.app',
    url: `${SITE_BASE_URL}/consult`,
  },
  knowsAbout: [
    'AI Agent System Design',
    'Enterprise Agentic Pipelines',
    'LangGraph Agent Orchestration',
    'Claude Code',
    'OpenAI Codex',
    'Agent Harness Training',
    'A2UI Protocol',
    'Generative UI',
    'Multi-Agent Workflows',
    'Analytics Automation',
    'RAG Systems',
    'Production LLM Pipelines',
    'Model Context Protocol (MCP)',
    'FastAPI',
    'Supabase pgvector',
    'Cloudflare Tunnel',
    'Prompt Engineering',
  ],
});

export interface ConsultFaqItem {
  q: string;
  a: string;
}

// /consult: the free intro call and paid sessions as a ProfessionalService
// provided by the Person, plus FAQPage for the Q&As visible on the page.
export const buildProfessionalServiceSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  '@id': `${SITE_BASE_URL}/consult#service`,
  name: 'Yanqing Jiang — AI agent systems consulting',
  description: sanitizeText(
    'Enterprise AI agent workflows, personal agent systems with durable memory, and hands-on training on the agentic stack. Start with a free 30-minute call.'
  ),
  url: `${SITE_BASE_URL}/consult`,
  image: DEFAULT_OG_IMAGE,
  email: 'hi@yanqing.app',
  areaServed: 'Worldwide',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Seattle',
    addressRegion: 'WA',
    addressCountry: 'US',
  },
  founder: PERSON_REF,
  provider: PERSON_REF,
  hasOfferCatalog: {
    '@type': 'OfferCatalog',
    name: 'AI agent systems, workflow automation, and agentic-stack training',
    itemListElement: LANDING_SERVICE_SUMMARY.map((service) => ({
      '@type': 'Offer',
      ...(service.price !== undefined
        ? { price: service.price, priceCurrency: service.priceCurrency ?? 'USD' }
        : {}),
      itemOffered: {
        '@type': 'Service',
        name: sanitizeText(service.name),
        description: sanitizeText(service.description),
        serviceType: sanitizeText(service.serviceType ?? service.name),
      },
    })),
  },
  potentialAction: {
    '@type': 'ScheduleAction',
    name: 'Book a free 30-minute call',
    target: `${SITE_BASE_URL}/consult`,
  },
});

export const buildConsultFaqSchema = (items: ConsultFaqItem[]) =>
  buildFaqSchema(items.map((item) => ({ question: item.q, answer: item.a })));

// SoftwareSourceCode is emitted ONLY when the project links a real GitHub repo
// (codeRepository). Concepts like "RAG" are not programming languages, so
// technologies go to keywords, not programmingLanguage.
const isGithubUrl = (value?: string) => {
  if (!value) return false;
  try {
    return new URL(value, SITE_BASE_URL).host === 'github.com';
  } catch {
    return false;
  }
};

export const buildSoftwareSchema = (project: Project) => {
  const codeRepository = isGithubUrl(project.link) ? toAbsoluteUrl(project.link) : undefined;
  if (!codeRepository) return undefined;
  const slug = project.canonicalId ?? project.id;
  const url = projectCanonicalUrl(slug);
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    '@id': `${url}#source-code`,
    name: sanitizeText(project.title),
    description: sanitizeText(ensureDescription(project)),
    url,
    codeRepository,
    ...projectDates(project),
    author: PERSON_REF,
    keywords: sanitizeStringList(project.seoKeywords ?? project.serviceTags ?? project.technologies),
  };
};

// Project pages are case studies: one Article per page (no SoftwareApplication —
// without offers/ratings it is not rich-result eligible and only produced GSC
// "missing field" warnings, and it mislabeled Power BI work and a fortune app
// as BusinessApplication software). Author and publisher are the Person @id.
export const buildArticleSchema = (project: Project) => {
  const slug = project.canonicalId ?? project.id;
  const url = projectCanonicalUrl(slug);
  const description = sanitizeText(ensureDescription(project));
  const headline = sanitizeText(project.seoTitle ?? `${project.title} | AI Systems Project`);
  const resolvedImage = projectOgImage(slug);
  const { datePublished, dateModified } = projectDates(project);

  const imageObjects = [
    {
      '@type': 'ImageObject',
      url: resolvedImage,
      width: 1200,
      height: 630,
      caption: sanitizeText(project.title),
    },
  ];

  const videoUrl = toAbsoluteUrl(project.pageVideo?.contentUrl ?? project.videoUrl);
  const videoThumb = toAbsoluteUrl(project.videoThumbnailUrl ?? project.posterUrl) ?? resolvedImage;
  const videoObject = videoUrl && project.pageVideo
    ? {
        '@type': 'VideoObject',
        name: sanitizeText(project.title),
        description,
        thumbnailUrl: videoThumb,
        contentUrl: videoUrl,
        uploadDate: project.pageVideo.uploadDate,
        ...(project.videoDurationISO ? { duration: project.videoDurationISO } : {}),
      }
    : undefined;

  const aboutThings = toThingList(project.about ?? project.serviceTags ?? []);
  const mentionThings = toThingList(project.mentions ?? []);
  const keywords = sanitizeStringList(project.seoKeywords ?? project.technologies);

  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${url}#article`,
    headline,
    description,
    url,
    inLanguage: 'en',
    author: personRef(),
    publisher: personRef(),
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    image: imageObjects,
    ...(videoObject ? { video: videoObject } : {}),
    datePublished,
    dateModified,
    ...(keywords.length ? { keywords } : {}),
    ...(aboutThings.length ? { about: aboutThings } : {}),
    ...(mentionThings.length ? { mentions: mentionThings } : {}),
  };
};

// Home: WebSite + OfferCatalog + SiteNavigationElement. The Dataset block was
// removed (business metrics are not a dataset and drew GSC Dataset warnings);
// FAQPage stays off the landing page.
export const buildLandingSchemas = (
  projects: Project[],
  navigation: NavigationDefinition[],
  _faqItems: FaqItem[] = []
) => [buildWebsiteSchema(projects), buildServiceCatalogSchema(), buildSiteNavigationSchema(navigation)];
