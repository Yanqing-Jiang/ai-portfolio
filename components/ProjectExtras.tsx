import React, { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
// @ts-ignore
import { Helmet } from 'react-helmet-async';
import type { Project } from '../types';
import { allPostsMeta as allPosts } from '../lib/blog/meta';
import { CONTACT_EMAIL, OFFERS } from '../lib/offers';
import { projectCanonicalPath } from '../constants/seo';
import { buildFaqSchema } from '../constants/structuredData';
import { isFullPageLink } from '../lib/links';
import { HOMER_THEME } from './homer-lite/theme';

/*
 * ProjectExtras — the shared, crawlable lower half of every project page.
 *
 * Mounted below the demo (or the header, when a project has no live demo) by
 * ProjectView, LegacyProjectPage, HomerLitePage and the custom demo routes.
 * Everything here is plain server-rendered HTML with real <a> links, so
 * prerendered project pages stop being dead ends for crawlers and visitors:
 *   1. At a glance  — statHighlights + primaryMetricValue (the same figures
 *                     llms-full.txt publishes; decision 7: keep them visible)
 *   2. Case study   — optional `caseStudy` sections
 *   3. Primary link — `project.link` as a real button (e.g. /homer console)
 *                     or back to the canonical project page from an alternate shell
 *   4. FAQ          — optional `faq`, plus FAQPage JSON-LD via its own Helmet
 *   5. Related writing — `relatedPosts` slugs, plus the /blog index
 *   6. Offer-matched CTA — `cta.offer` → /consult?path=…, plus a mailto
 *
 * Visual system matches the landing page by default (bg #12110F, surface #191816,
 * bone #F1EADF, muted #A8A096, hairline #37332E, vermilion #F04A32), with a
 * `variant="homer"` option that adopts HOMER_THEME for `/homer`.
 */

interface ProjectExtrasProps {
  project: Project;
  /** Hide the "At a glance" block when the host page already shows the same facts. */
  hideFacts?: boolean;
  /** Hide the offer CTA aside when the host page already renders its own CTA. */
  hideCta?: boolean;
  /** Match the host page's visual system ('homer' uses HOMER_THEME tokens). */
  variant?: 'default' | 'homer';
  className?: string;
}

const formatMetric = (value: number) => value.toLocaleString('en-US');

export const ProjectExtras: React.FC<ProjectExtrasProps> = ({
  project,
  hideFacts = false,
  hideCta = false,
  variant = 'default',
  className = '',
}) => {
  const location = useLocation();
  const offer = OFFERS[project.cta?.offer ?? 'enterprise'];
  const ctaHeading = project.cta?.heading ?? offer.heading;
  const ctaBody = project.cta?.body ?? offer.body;
  const faq = project.faq ?? [];
  const faqSchema = useMemo(() => (faq.length ? buildFaqSchema(faq) : null), [faq]);

  const related = useMemo(
    () =>
      (project.relatedPosts ?? [])
        .map((slug) => allPosts.find((p) => p.slug === slug))
        .filter((p): p is (typeof allPosts)[number] => Boolean(p)),
    [project.relatedPosts]
  );

  const facts = project.statHighlights ?? [];
  const metric = project.primaryMetricValue;
  const showFacts = !hideFacts && (facts.length > 0 || !!metric);

  // A project whose alternate experience lives elsewhere (e.g. /supreme-metric)
  // gets a real link there from the canonical page, and from the alternate shell
  // links back to the canonical project page.
  const canonicalPath = projectCanonicalPath(project.canonicalId ?? project.id);
  const primaryLink =
    project.link && project.link !== location.pathname && project.link !== `/project/${project.id}`
      ? project.link
      : location.pathname !== canonicalPath
        ? canonicalPath
        : null;
  const primaryLinkLabel =
    primaryLink === canonicalPath
      ? `Read the ${project.title} overview`
      : (project.linkText ?? `Open ${project.title}`);

  const isHomer = variant === 'homer';
  const sectionClass = isHomer
    ? 'border-t border-[#e8e4dc]/[0.08] py-16 md:py-24'
    : 'border-t border-[#37332E] py-12 sm:py-16';
  const h2Class = isHomer
    ? 'text-3xl md:text-4xl font-medium tracking-tight text-[#e8e4dc]'
    : 'text-[24px] sm:text-[28px] font-black tracking-[-0.03em] text-[#F1EADF]';
  const containerClass = isHomer
    ? 'mx-auto max-w-5xl px-4 md:px-12'
    : 'mx-auto max-w-[880px] px-4 min-[390px]:px-6 lg:px-10';
  const accentTextClass = isHomer ? 'text-[#d4a056]' : 'text-[#F04A32]';
  const headingStyle = isHomer ? { fontFamily: HOMER_THEME.fontSerif } : undefined;
  const monoStyle = isHomer ? { fontFamily: HOMER_THEME.fontMono } : undefined;

  return (
    <div
      className={`${isHomer ? 'bg-[#0b0a08] text-[#e8e4dc]' : 'bg-[#12110F] text-[#F1EADF]'} antialiased ${className}`}
      style={{ colorScheme: 'dark' }}
      data-project-extras={project.id}
    >
      {faqSchema && (
        <Helmet>
          <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
        </Helmet>
      )}
      <div className={containerClass}>
        {showFacts && (
          <section className={sectionClass} aria-labelledby={`facts-${project.id}`}>
            <h2 id={`facts-${project.id}`} className={h2Class} style={headingStyle}>
              At a glance<span className={accentTextClass}>.</span>
            </h2>
            {metric && (
              <p className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[44px] sm:text-[56px] font-black leading-none tracking-[-0.03em] text-[#F1EADF]" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatMetric(metric.value)}
                </span>
                <span className={`font-mono text-[12px] uppercase tracking-[0.14em] ${accentTextClass}`} style={monoStyle}>
                  {[metric.unitText, metric.label].filter(Boolean).join(' · ')}
                </span>
              </p>
            )}
            {facts.length > 0 && (
              <ul className="mt-6 space-y-3">
                {facts.map((fact) => (
                  <li key={fact} className={`flex gap-3 text-[15px] sm:text-[16px] leading-[1.6] ${isHomer ? 'text-[#9a9489]' : 'text-[#A8A096]'}`}>
                    <span className={`mt-[0.7em] h-1.5 w-1.5 shrink-0 ${isHomer ? 'bg-[#d4a056]' : 'bg-[#F04A32]'}`} aria-hidden="true" />
                    <span>{fact}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {project.caseStudy && project.caseStudy.sections.length > 0 && (
          <section id="case-study" className={sectionClass} aria-labelledby={`case-study-${project.id}`}>
            <h2 id={`case-study-${project.id}`} className={h2Class} style={headingStyle}>
              Case study<span className={accentTextClass}>.</span>
            </h2>
            {project.caseStudy.summary && (
              <p className={`mt-6 text-[17px] sm:text-[18px] leading-[1.6] ${isHomer ? 'text-[#e8e4dc]' : 'text-[#F1EADF]'}`}>{project.caseStudy.summary}</p>
            )}
            <div className="mt-8 space-y-10">
              {project.caseStudy.sections.map((section) => (
                <div key={section.heading}>
                  <h3 className={`text-[19px] sm:text-[20px] font-bold tracking-[-0.02em] ${isHomer ? 'text-[#e8e4dc]' : 'text-[#F1EADF]'}`} style={headingStyle}>{section.heading}</h3>
                  {section.paragraphs?.map((para, i) => (
                    <p key={i} className={`mt-3 text-[15px] sm:text-[16px] leading-[1.7] ${isHomer ? 'text-[#9a9489]' : 'text-[#A8A096]'}`}>
                      {para}
                    </p>
                  ))}
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {section.bullets.map((b) => (
                        <li key={b} className={`flex gap-3 text-[15px] sm:text-[16px] leading-[1.6] ${isHomer ? 'text-[#9a9489]' : 'text-[#A8A096]'}`}>
                          <span className={`mt-[0.7em] h-1 w-1 shrink-0 ${isHomer ? 'bg-[#9a9489]' : 'bg-[#A8A096]'}`} aria-hidden="true" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {primaryLink && (
          <section className={sectionClass}>
            <Link
              to={primaryLink}
              reloadDocument={isFullPageLink(primaryLink)}
              className="group inline-flex min-h-[44px] items-center gap-2 rounded-[4px] border border-[#37332E] bg-[#191816] px-5 py-2.5 text-[15px] font-semibold text-[#F1EADF] transition-colors hover:border-[#A8A096]"
            >
              <span>{primaryLinkLabel}</span>
              <span className={`${accentTextClass} transition-transform duration-200 group-hover:translate-x-1`} aria-hidden="true">→</span>
            </Link>
          </section>
        )}

        {faq.length > 0 && (
          <section className={sectionClass} aria-labelledby={`faq-${project.id}`}>
            {isHomer && (
              <div
                className="text-[11px] tracking-[0.32em] uppercase mb-5"
                style={{ fontFamily: HOMER_THEME.fontMono, color: HOMER_THEME.accent }}
              >
                faq
              </div>
            )}
            <h2 id={`faq-${project.id}`} className={h2Class} style={headingStyle}>
              Questions<span className={accentTextClass}>.</span>
            </h2>
            <div className={`mt-8 divide-y border-y ${isHomer ? 'divide-[#e8e4dc]/[0.08] border-[#e8e4dc]/[0.08]' : 'divide-[#37332E] border-[#37332E]'}`}>
              {faq.map((item) => (
                <div key={item.question} className="py-6">
                  <h3 className={`text-[16px] sm:text-[18px] font-medium ${isHomer ? 'text-[#e8e4dc]' : 'font-semibold text-[#F1EADF]'}`} style={headingStyle}>{item.question}</h3>
                  <p className={`mt-2 text-[15px] leading-[1.65] max-w-3xl ${isHomer ? 'text-[#9a9489]' : 'text-[#A8A096]'}`}>{item.answer}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className={sectionClass} aria-labelledby={`writing-${project.id}`}>
          <h2
            id={`writing-${project.id}`}
            className={isHomer ? 'text-[11px] uppercase tracking-[0.32em] text-[#d4a056]' : 'font-mono text-[12px] uppercase tracking-[0.2em] text-[#A8A096]'}
            style={monoStyle}
          >
            Related writing
          </h2>
          {related.length > 0 && (
            <ul className="mt-5 space-y-1">
              {related.map((post) => (
                <li key={post.slug}>
                  <Link
                    to={`/blog/${post.slug}`}
                    className={`group inline-flex min-h-[44px] items-center gap-2 text-[16px] ${isHomer ? 'font-medium text-[#e8e4dc] hover:text-white' : 'font-semibold text-[#F1EADF] hover:text-white'} transition-colors`}
                    style={headingStyle}
                  >
                    <span className={`underline decoration-1 underline-offset-4 ${isHomer ? 'decoration-[#e8e4dc]/20 group-hover:decoration-[#d4a056]' : 'decoration-[#37332E] group-hover:decoration-[#F04A32]'}`}>
                      {post.frontmatter.title}
                    </span>
                    <span className={accentTextClass} aria-hidden="true">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
            <Link
              to="/blog"
              className={`inline-flex min-h-[44px] items-center text-[14px] transition-colors ${isHomer ? 'text-[#9a9489] hover:text-[#e8e4dc]' : 'text-[#A8A096] hover:text-[#F1EADF]'}`}
              style={monoStyle}
            >
              All writing →
            </Link>
            <a
              href="/#work"
              className={`inline-flex min-h-[44px] items-center text-[14px] transition-colors ${isHomer ? 'text-[#9a9489] hover:text-[#e8e4dc]' : 'text-[#A8A096] hover:text-[#F1EADF]'}`}
              style={monoStyle}
            >
              More projects →
            </a>
          </div>
        </section>
      </div>

      {!hideCta && (
        <aside className="border-t border-[#37332E] bg-[#191816]" aria-label="Work with Yanqing">
          <div className="mx-auto max-w-[880px] px-4 min-[390px]:px-6 py-14 sm:py-20 lg:px-10">
            <p className="font-mono text-[12px] uppercase tracking-[0.2em] text-[#F04A32]">{offer.name}</p>
            <h2 className="mt-3 text-[28px] sm:text-[36px] font-black leading-[1.1] tracking-[-0.03em] text-[#F1EADF]">
              {ctaHeading}
            </h2>
            <p className="mt-4 max-w-[56ch] text-[15px] sm:text-[17px] leading-[1.6] text-[#A8A096]">{ctaBody}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
              <Link
                to={offer.href}
                className="group inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] bg-[#F04A32] px-6 py-3 text-[15px] font-semibold text-[#12110F] transition-colors duration-200 hover:bg-[#D63B27]"
              >
                <span>Book a free 30-min call</span>
                <span className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true">→</span>
              </Link>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex min-h-[44px] items-center text-[15px] font-semibold text-[#A8A096] transition-colors hover:text-[#F1EADF]"
              >
                or email {CONTACT_EMAIL}
              </a>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};

export default ProjectExtras;
