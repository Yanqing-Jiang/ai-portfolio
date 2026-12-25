export interface Project {
  id: string;
  canonicalId?: string;
  noindex?: boolean;
  title: string;
  description: string;
  cardDescription?: string;
  technologies: string[];
  hasChat?: boolean;
  isLegacy?: boolean;
  systemInstruction?: string;
  defaultPrompts?: string[];
  imageUrl?: string;
  coverUrl?: string;
  link?: string;
  contentHtml?: string;
  gifUrl?: string;
  videoUrl?: string;
  posterUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string[];
  ogImage?: string;
  datePublished?: string;
  dateModified?: string;
  serviceTags?: string[];
  statHighlights?: string[];
  linkText?: string; // SEO-friendly anchor text, e.g., "Agent-to-UI case study"
  primaryMetricValue?: {
    label?: string;
    value: number;
    unitText?: string;
  };
  // Phase C — schema.org entity-graph density fields. Cited 2026 research
  // (digitalapplied) attributes a 4.8x AI-citation boost to pages connected
  // to 15+ canonical entities. `mentions` lists canonical entity names that
  // appear in the project's body (e.g., "LangGraph", "Claude Agent SDK",
  // "A2UI Protocol"). `about` is the broader topical aboutness (defaults to
  // serviceTags when omitted). Both render as schema.org Thing objects.
  mentions?: string[];
  about?: string[];
  // Phase C — VideoObject support. `videoUrl` already exists above; these
  // extend it for the schema.org VideoObject embed in Article markup.
  // Multi-modal content (text + image + video) gets +156% AI selection rate.
  /** Only for videos shown on the project page. Gallery previews alone don't qualify.
   * Use a zoned ISO timestamp and override the URL if the page uses a different file. */
  pageVideo?: { uploadDate: string; contentUrl?: string };
  videoThumbnailUrl?: string;
  videoDurationISO?: string; // ISO 8601 duration, e.g., "PT2M30S"
  // Project template (content pass, 2026-12). All optional; ProjectExtras
  // renders whatever is present below the demo/header on every project page.
  /** Written case study rendered as crawlable sections (problem, approach, results, lessons...). */
  caseStudy?: ProjectCaseStudy;
  /** Visible FAQ; also emitted as FAQPage JSON-LD by ProjectExtras. */
  faq?: ProjectFaqItem[];
  /** Blog post slugs (content/blog/<slug>.mdx) to link as related reading. */
  relatedPosts?: string[];
  /** Offer-matched call to action shown at the end of the page. */
  cta?: ProjectCta;
}

export type OfferPath = 'enterprise' | 'individual' | 'training';

export interface ProjectCaseStudySection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface ProjectCaseStudy {
  /** One-paragraph lede shown above the sections. */
  summary?: string;
  sections: ProjectCaseStudySection[];
}

export interface ProjectFaqItem {
  question: string;
  answer: string;
}

export interface ProjectCta {
  offer: OfferPath;
  /** Optional overrides; defaults come from the offer. */
  heading?: string;
  body?: string;
}

export interface ProjectYear {
  year: number;
  subtitle?: string;
  label?: string;
  hiddenOnLanding?: boolean;
  projects: Project[];
}

export interface ChatMessage {
  id:string;
  role: 'user' | 'model' | 'audio';
  text?: string;
  audioUrl?: string;
}
