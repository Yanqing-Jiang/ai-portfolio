// ConsultHelmet — head tags for /consult, the money page. Emits the page meta
// plus ProfessionalService (the consulting offer, provided by the site-wide
// Person @id) and FAQPage for the Q&As rendered visibly on the page. Pass the
// same FAQ array the page renders so markup never drifts from visible copy.
import React from 'react';
import { Helmet } from 'react-helmet-async';
import { DEFAULT_OG_IMAGE, DEFAULT_TWITTER_HANDLE, SITE_BASE_URL } from '../../constants/seo';
import {
  buildConsultFaqSchema,
  buildProfessionalServiceSchema,
  type ConsultFaqItem,
} from '../../constants/structuredData';

const CONSULT_URL = `${SITE_BASE_URL}/consult`;
const OG_TITLE = 'From Business Question to Action—Without a Dashboard';
const OG_DESCRIPTION =
  'See how agent systems turn business questions into SQL, charts, insights, and action—with humans in the loop.';

interface ConsultHelmetProps {
  title: string;
  description: string;
  faq: ConsultFaqItem[];
}

export const ConsultHelmet: React.FC<ConsultHelmetProps> = ({ title, description, faq }) => (
  <Helmet>
    <title>{title}</title>
    <meta name="description" content={description} />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href={CONSULT_URL} />
    <link rel="preconnect" href="https://portfolio-api.yanqing.app" crossOrigin="anonymous" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content={OG_TITLE} />
    <meta property="og:description" content={OG_DESCRIPTION} />
    <meta property="og:url" content={CONSULT_URL} />
    <meta property="og:image" content={DEFAULT_OG_IMAGE} />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="AI agent system builder." />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content={DEFAULT_TWITTER_HANDLE} />
    <meta name="twitter:title" content={OG_TITLE} />
    <meta name="twitter:description" content={OG_DESCRIPTION} />
    <meta name="twitter:image" content={DEFAULT_OG_IMAGE} />
    <script type="application/ld+json">{JSON.stringify(buildProfessionalServiceSchema())}</script>
    {faq.length > 0 && (
      <script type="application/ld+json">{JSON.stringify(buildConsultFaqSchema(faq))}</script>
    )}
  </Helmet>
);

export default ConsultHelmet;
