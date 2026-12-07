import React, { Suspense, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import type { Project } from '../types';
import ProjectHelmet from './ProjectHelmet';
import ProjectMedia from './ProjectMedia';
import ProjectExtras from './ProjectExtras';
import { PROJECT_CHAT_DETAILS } from '../constants/projectChatDetails';

const Chat = React.lazy(() => import('./Chat'));
const LinkedInPhotoPage = React.lazy(() =>
  import('./linkedinPhoto/Page').then((m) => ({ default: m.Page }))
);
const ConversationalAnalyticsPage = React.lazy(
  () => import('./conversationalAnalytics/ConversationalAnalyticsPage')
);
const LegacyProjectPage = React.lazy(() => import('./LegacyProjectPage'));

interface ProjectViewProps {
  project: Project;
}

// Function: ProjectView — called from AppRoutes to decide which project UI to mount; routes Conversational Analytics (including the legacy Next Gen alias) to the Claude SSE page and falls back to generic chat for legacy cards.
const ProjectView: React.FC<ProjectViewProps> = ({ project }) => {
  const [hasStartedChat, setHasStartedChat] = useState(false);
  const [isHeaderCollapsed, setIsHeaderCollapsed] = useState(false);

  useEffect(() => {
    setHasStartedChat(false);
    setIsHeaderCollapsed(false);
  }, [project.id]);

  // Function: handleFirstMessage — triggered by Chat on the first user turn to collapse the hero header and reveal more vertical space.
  const handleFirstMessage = () => {
    if (!hasStartedChat) {
      setHasStartedChat(true);
      setIsHeaderCollapsed(true);
    }
  };

  if (project.id === 'conversational-analytics' || project.id === 'next-gen-analytics-agent') {
    return (
      <>
        <ProjectHelmet project={project} />
        <article className="h-full" aria-label={project.title}>
          <Suspense fallback={<div className="h-full min-h-[60vh] bg-[#0B1120]" />}>
            <ConversationalAnalyticsPage />
          </Suspense>
        </article>
        <ProjectExtras project={project} />
      </>
    );
  }

  if (project.id === 'linkedin-photo') {
    return (
      <>
        <ProjectHelmet project={project} />
        <article className="h-full" aria-label={project.title}>
          <Suspense fallback={<div className="h-full min-h-[60vh] bg-slate-950" />}>
            <LinkedInPhotoPage />
          </Suspense>
        </article>
        <ProjectExtras project={project} />
      </>
    );
  }

  if (project.isLegacy || project.contentHtml) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
        <LegacyProjectPage project={project} />
      </Suspense>
    );
  }

  // Projects with no chat instructions (e.g. Homer, Supreme Metric, whose live
  // experience is a dedicated page) render as a plain document: header + the
  // crawlable extras, no context-free chatbot.
  const isSqlCopilotProject = project.id === 'next-gen-analytics-sql';
  const hasChat = Boolean(isSqlCopilotProject || project.hasChat || project.systemInstruction?.trim());

  return (
    <>
      <ProjectHelmet project={project} />
      <article
        className={hasChat ? 'flex flex-col h-full overflow-hidden' : 'flex flex-col'}
        aria-labelledby={`project-title-${project.id}`}
      >
        <motion.header
          initial={false}
          animate={isHeaderCollapsed ? { height: 60 } : { height: 'auto' }}
          transition={{ duration: 0.3, ease: 'easeInOut' }}
          className="flex-shrink-0 border-b border-[#37332E] bg-[#12110F] overflow-hidden"
        >
        {isHeaderCollapsed ? (
          <div
            className="h-full flex items-center justify-between px-4 md:px-6 lg:px-8 cursor-pointer"
            onClick={() => setIsHeaderCollapsed(false)}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <h1 id={`project-title-${project.id}`} className="text-lg md:text-xl font-black tracking-[-0.03em] text-[#F1EADF] truncate">
                {project.title}<span className="text-[#F04A32]">.</span>
              </h1>
              <div className="hidden sm:flex gap-2">
                {project.technologies.slice(0, 3).map(tech => (
                  <span
                    key={tech}
                    className="px-2 py-0.5 rounded-[4px] border border-[#37332E] bg-[#191816] font-mono text-[10px] uppercase tracking-[0.08em] text-[#A8A096]"
                  >
                    {tech}
                  </span>
                ))}
                {project.technologies.length > 3 && (
                  <span className="px-2 py-0.5 rounded-[4px] border border-[#37332E] bg-[#191816] font-mono text-[10px] uppercase tracking-[0.08em] text-[#A8A096]">
                    +{project.technologies.length - 3}
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); setIsHeaderCollapsed(false); }}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] transition-colors text-[#A8A096] hover:bg-[#191816] hover:text-[#F1EADF] shrink-0"
              title="Expand header"
              aria-label="Expand project header"
              aria-expanded={!isHeaderCollapsed}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        ) : (
          <div className="p-4 sm:p-5 md:p-6 lg:p-8 relative">
            <div className="flex flex-col md:flex-row gap-4 sm:gap-6 md:gap-8">
              <div className="flex-1 flex flex-col justify-center min-w-0">
                <h1
                  id={`project-title-${project.id}`}
                  className="text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl font-black tracking-[-0.03em] text-[#F1EADF] mb-2 sm:mb-3 md:mb-4 leading-tight"
                >
                  {project.title}<span className="text-[#F04A32]">.</span>
                </h1>
                <div className="text-[#A8A096] text-sm sm:text-base lg:text-lg max-w-none md:max-w-3xl mb-3 sm:mb-4 md:mb-6 space-y-2 sm:space-y-3 max-h-40 sm:max-h-52 md:max-h-none overflow-y-auto md:overflow-visible overscroll-contain">
                  {project.description.split('\n').map((line, idx) => {
                    const trimmed = line.trim();
                    if (trimmed.startsWith('http')) {
                      if (trimmed.includes('medium.com')) {
                        return (
                          <p key={idx} className="flex items-center gap-2">
                            <a
                              href={trimmed}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 text-[#F1EADF] hover:text-white transition-colors group"
                            >
                              <img
                                src="https://yanqinghot.blob.core.windows.net/public-access/Medium_logo_Monogram.svg.png"
                                alt="Medium"
                                className="w-5 h-5 sm:w-6 sm:h-6 group-hover:scale-110 transition-transform"
                              />
                              <span className="text-sm sm:text-base">Read the full story on Medium</span>
                            </a>
                          </p>
                        );
                      }
                      return (
                        <p key={idx}>
                          <a
                            href={trimmed}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#F04A32] hover:text-[#D63B27] hover:underline break-all"
                          >
                            {trimmed}
                          </a>
                        </p>
                      );
                    }
                    return <p key={idx} className="leading-relaxed">{line}</p>;
                  })}
                </div>
                <div className="flex gap-1.5 sm:gap-2 flex-wrap mt-auto pr-12 md:pr-0">
                  {project.technologies.map(tech => (
                    <span
                      key={tech}
                      className="border border-[#37332E] bg-[#191816] text-[#A8A096] font-mono text-[10px] sm:text-xs uppercase tracking-[0.08em] px-2 sm:px-3 py-1 sm:py-1.5 rounded-[4px] whitespace-nowrap"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
              {(project.videoUrl || project.gifUrl || project.imageUrl) && (
                <div className="hidden md:block md:w-1/3 lg:w-2/5 shrink-0 self-center aspect-video rounded-[6px] border border-[#37332E] overflow-hidden">
                  <ProjectMedia
                    src={project.gifUrl ?? project.imageUrl ?? ''}
                    videoUrl={project.videoUrl}
                    posterUrl={project.posterUrl}
                    alt={project.title}
                    loading="lazy"
                    sizes="(min-width: 1024px) 40vw, (min-width: 768px) 33vw, 1px"
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                </div>
              )}
            </div>
            {hasChat && project.caseStudy && (
              <a
                href="#case-study"
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 text-[14px] font-semibold text-[#A8A096] transition-colors hover:text-[#F1EADF]"
              >
                Read the case study <span className="text-[#F04A32]" aria-hidden="true">↓</span>
              </a>
            )}
            {hasChat && (
            <button
              onClick={() => setIsHeaderCollapsed(!isHeaderCollapsed)}
              className="absolute bottom-2 right-2 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] transition-colors text-[#A8A096] hover:bg-[#191816] hover:text-[#F1EADF]"
              title="Collapse header"
              aria-label="Collapse project header"
              aria-expanded={!isHeaderCollapsed}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
              </svg>
            </button>
            )}
          </div>
        )}
      </motion.header>
      {hasChat && (
        <section
          className={`flex-1 min-h-0 ${isSqlCopilotProject ? 'bg-[#12110F]' : 'bg-gray-900'}`}
          aria-label={`${project.title} interactive workspace`}
        >
          <Suspense
            fallback={
              <div
                className={`h-full min-h-[320px] ${isSqlCopilotProject ? 'bg-[#12110F]' : 'bg-gray-900'}`}
              />
            }
          >
            {isSqlCopilotProject ? (
              <ConversationalAnalyticsPage
                variant="sql-copilot"
                title={project.title}
                starterPrompts={PROJECT_CHAT_DETAILS[project.id]?.defaultPrompts}
                onFirstMessage={handleFirstMessage}
              />
            ) : (
              <Chat project={project} onFirstMessage={handleFirstMessage} />
            )}
          </Suspense>
        </section>
      )}
    </article>
    <ProjectExtras project={project} />
    </>
  );
};

export default ProjectView;
