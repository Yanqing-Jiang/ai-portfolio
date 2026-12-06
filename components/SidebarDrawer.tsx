import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import type { Project, ProjectYear } from '../types';
import { projectCanonicalPath } from '../constants/seo';
import { SignInIcon } from './icons/SignInIcon';
import { ChevronDown } from 'lucide-react';
import { authService, type AuthState } from '../services/auth';
import { AuthModal } from './AuthModal';
import { listedPosts, formatPostDateShort } from '../lib/blog/meta';
import type { BlogPostMeta } from '../lib/blog/meta';
import { isFullPageLink } from '../lib/links';
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion';

export interface SidebarDrawerProps {
  open: boolean;
  onClose: () => void;
  projectData: ProjectYear[];
  selectedProject: Project | null;
  onSelectProject: (project: Project) => void;
  onGoHome: () => void;
  onPrefetchRoute?: (path: string) => void;
}

const SidebarDrawer: React.FC<SidebarDrawerProps> = ({
  open,
  onClose,
  projectData,
  selectedProject,
  onSelectProject,
  onGoHome,
  onPrefetchRoute,
}) => {
  const location = useLocation();
  const [tab, setTab] = useState<'projects' | 'blog'>(() =>
    location.pathname.startsWith('/blog') ? 'blog' : 'projects'
  );

  const postsByYear = useMemo(() => {
    const grouped: Record<number, BlogPostMeta[]> = {};
    for (const post of listedPosts) {
      const year = new Date(post.frontmatter.publishedAt).getUTCFullYear();
      if (!grouped[year]) grouped[year] = [];
      grouped[year].push(post);
    }
    return grouped;
  }, []);

  const [authState, setAuthState] = useState<AuthState>(() => authService.getCurrentState());
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [hoveredProject, setHoveredProject] = useState<Project | null>(null);
  const [collapsedYears, setCollapsedYears] = useState<Record<number, boolean>>(() => ({
    2021: true,
  }));
  const prefersReducedMotion = usePrefersReducedMotion();

  const toggleYear = (year: number) => {
    setCollapsedYears((prev) => ({
      ...prev,
      [year]: !prev[year],
    }));
  };

  const handleProjectClick = (project: Project) => {
    setHoveredProject(null);
    onClose();
    onSelectProject(project);
  };

  useEffect(() => {
    setHoveredProject(null);
  }, [location.pathname, open]);

  useEffect(() => {
    if (open) setTab(location.pathname.startsWith('/blog') ? 'blog' : 'projects');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const unsubscribe = authService.subscribe(setAuthState);
    return unsubscribe;
  }, []);

  const handleAuthAction = () => {
    if (authState.user) {
      authService.signOut();
    } else {
      setShowAuthModal(true);
    }
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={prefersReducedMotion ? { duration: 0 } : undefined}
              onClick={onClose}
              className="fixed inset-0 z-[60] bg-[#12110F]/70 backdrop-blur-sm"
            />
            <motion.aside
              initial={prefersReducedMotion ? false : { x: '-100%' }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: '-100%' }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-y-0 left-0 z-[70] flex w-[85vw] flex-col border-r border-[#37332E] bg-[#12110F] px-7 pb-4 sm:w-80"
              style={{ colorScheme: 'dark' }}
            >
              <div className="-mx-7 mb-5 border-b border-[#37332E] px-7">
                <div className="flex h-16 items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoHome();
                    }}
                    aria-label="Back to home"
                    className="group flex min-h-[44px] items-center text-[16px] font-black tracking-[-0.03em] text-[#F1EADF] transition-colors hover:text-white"
                  >
                    Yanqing Jiang<span className="text-[#F04A32] transition-transform duration-200 group-hover:scale-125">.</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close menu"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] text-[#A8A096] transition-colors hover:text-[#F1EADF]"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="mb-6 flex gap-1 rounded-[4px] border border-[#37332E] p-1">
                <button
                  onClick={() => setTab('projects')}
                  className={`flex-1 py-2 rounded-[3px] font-mono text-[11px] tracking-[0.18em] uppercase transition-colors ${tab === 'projects' ? 'bg-[#F04A32] text-[#12110F]' : 'text-[#A8A096] hover:text-[#F1EADF]'}`}
                >
                  Projects
                </button>
                <button
                  onClick={() => setTab('blog')}
                  className={`flex-1 py-2 rounded-[3px] font-mono text-[11px] tracking-[0.18em] uppercase transition-colors ${tab === 'blog' ? 'bg-[#F04A32] text-[#12110F]' : 'text-[#A8A096] hover:text-[#F1EADF]'}`}
                >
                  Blog
                </button>
              </div>

              <nav className="sidebar-scrollbar relative -mr-6 flex-1 overflow-y-auto overflow-x-hidden pr-6">
                {tab === 'blog' && (
                  <div className="space-y-8 py-1">
                    {Object.entries(postsByYear)
                      .sort(([a], [b]) => Number(b) - Number(a))
                      .map(([year, posts]) => (
                        <div key={year}>
                          <div className="flex items-center gap-3 mb-4">
                            <span className="w-1.5 h-1.5 shrink-0 bg-[#F04A32]" />
                            <span className="font-mono text-[11px] tracking-[0.22em] uppercase shrink-0 text-[#A8A096]">
                              {year}
                            </span>
                            <div className="flex-1 h-px bg-[#37332E]" />
                          </div>
                          <div className="space-y-4 pl-1">
                            {posts.map((post) => {
                              const path = `/blog/${post.slug}`;
                              const isActive = location.pathname === path;
                              return (
                                <Link
                                  key={post.slug}
                                  to={path}
                                  onClick={onClose}
                                  onMouseEnter={() => onPrefetchRoute?.(path)}
                                  onFocus={() => onPrefetchRoute?.(path)}
                                  className="group/link block"
                                >
                                  <h3
                                    className={`text-[15px] leading-snug font-medium transition-colors line-clamp-2 ${isActive ? 'text-[#F04A32]' : 'text-[#F1EADF] group-hover/link:text-[#F04A32]'}`}
                                    title={post.frontmatter.title}
                                  >
                                    {post.frontmatter.title}
                                  </h3>
                                  <p className="font-mono text-[10px] text-[#A8A096] mt-1 tracking-[0.12em] uppercase">
                                    {formatPostDateShort(post.frontmatter.publishedAt)} · {post.readingMinutes} min
                                  </p>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                  </div>
                )}

                {tab === 'projects' && (
                  <div className="flex flex-col gap-5 py-1">
                    {projectData.map(({ year, projects, label }) => {
                      const isCollapsed = Boolean(collapsedYears[year]);
                      const listId = `drawer-projects-${year}`;
                      const headingId = `drawer-year-heading-${year}`;
                      const projectNoun = projects.length === 1 ? 'project' : 'projects';
                      const groupLabel =
                        year === 2021 ? `Pre-AI ${projectNoun}` : `${year} ${projectNoun}`;

                      return (
                        <section
                          key={year}
                          aria-labelledby={headingId}
                          className="flex flex-col border-b border-[#37332E]/80 pb-5 last:border-b-0 last:pb-2"
                        >
                          <div className="mb-2 flex items-baseline justify-between gap-2">
                            <div className="flex min-w-0 items-baseline gap-2">
                              <h3
                                id={headingId}
                                className={`shrink-0 font-black tracking-[-0.03em] text-[#F1EADF] ${
                                  year === 2021 ? 'text-[16px]' : 'text-xl'
                                }`}
                              >
                                {year === 2021 ? 'Pre-AI Projects' : year}
                              </h3>
                              {year !== 2021 && label && (
                                <span className="max-w-[140px] truncate font-mono text-[10px] uppercase tracking-[0.14em] text-[#A8A096]">
                                  {label}
                                </span>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A8A096]">
                              {projects.length} {projectNoun}
                            </span>
                          </div>

                          <AnimatePresence initial={false}>
                            {!isCollapsed && (
                              <motion.ul
                                id={listId}
                                initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={
                                  prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }
                                }
                                transition={
                                  prefersReducedMotion
                                    ? { duration: 0 }
                                    : { duration: 0.3, ease: 'easeInOut' }
                                }
                                className="relative ml-1 space-y-0.5 overflow-hidden border-l border-[#37332E] pl-4"
                              >
                                {projects.map((project, idx) => {
                                  const isActive = selectedProject?.id === project.id;
                                  const targetPath = projectCanonicalPath(
                                    project.canonicalId ?? project.id
                                  );
                                  return (
                                    <motion.li
                                      key={project.id}
                                      initial={
                                        prefersReducedMotion ? false : { opacity: 0, x: -8 }
                                      }
                                      animate={{ opacity: 1, x: 0 }}
                                      transition={
                                        prefersReducedMotion
                                          ? { duration: 0 }
                                          : { delay: idx * 0.03 }
                                      }
                                    >
                                      <Link
                                        to={targetPath}
                                        reloadDocument={isFullPageLink(targetPath)}
                                        onClick={() => handleProjectClick(project)}
                                        onMouseEnter={() => {
                                          setHoveredProject(project);
                                          onPrefetchRoute?.(targetPath);
                                        }}
                                        onFocus={() => onPrefetchRoute?.(targetPath)}
                                        onMouseLeave={() => setHoveredProject(null)}
                                        className={`
                                          group/link relative -ml-px block rounded-[4px] px-3 py-1.5 transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F04A32]
                                          ${isActive ? 'bg-[#191816]' : 'hover:bg-[#191816]'}
                                        `}
                                      >
                                        {isActive && (
                                          <motion.div
                                            layoutId="active-pill"
                                            className="absolute bottom-1 left-[-1px] top-1 w-0.5 bg-[#F04A32]"
                                            transition={
                                              prefersReducedMotion
                                                ? { duration: 0 }
                                                : { type: 'spring', damping: 20, stiffness: 260 }
                                            }
                                          />
                                        )}
                                        <span
                                          className={`block text-[14px] font-medium tracking-tight transition-colors duration-200 ${
                                            isActive
                                              ? 'text-[#F1EADF]'
                                              : 'text-[#A8A096] group-hover/link:text-[#F1EADF]'
                                          }`}
                                        >
                                          {project.title}
                                        </span>
                                      </Link>
                                    </motion.li>
                                  );
                                })}
                              </motion.ul>
                            )}
                          </AnimatePresence>

                          <div className="mt-2.5 flex justify-center">
                            <button
                              type="button"
                              onClick={() => toggleYear(year)}
                              aria-expanded={!isCollapsed}
                              aria-controls={listId}
                              className="inline-flex min-h-[44px] max-w-full items-center justify-center gap-2 rounded-full bg-[#F04A32] px-4 py-2.5 text-[12px] font-semibold tracking-[0.01em] text-[#12110F] transition-colors duration-200 hover:bg-[#F35B44] active:bg-[#E3452E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F1EADF] motion-reduce:transition-none motion-reduce:duration-0"
                            >
                              <ChevronDown
                                aria-hidden="true"
                                className={`h-4 w-4 shrink-0 stroke-[2.5] transition-transform duration-200 motion-reduce:transition-none motion-reduce:duration-0 ${
                                  isCollapsed ? 'rotate-0' : 'rotate-180'
                                }`}
                              />
                              <span className="leading-tight">
                                {isCollapsed
                                  ? `Show ${groupLabel} · ${projects.length}`
                                  : `Hide ${groupLabel}`}
                              </span>
                            </button>
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}
              </nav>

              <div className="mt-auto pt-4 border-t border-[#37332E]">
                <button
                  onClick={handleAuthAction}
                  className="flex items-center gap-4 w-full group py-3 px-4 border border-[#37332E] hover:border-[#F04A32] bg-transparent hover:bg-[#191816] rounded-[4px] transition-colors duration-200"
                >
                  <div className="w-9 h-9 rounded-[4px] border border-[#37332E] flex items-center justify-center text-[#A8A096] group-hover:text-[#F04A32] group-hover:border-[#F04A32] transition-colors duration-200">
                    <SignInIcon />
                  </div>
                  <div className="flex flex-col text-left min-w-0">
                    <span className="font-mono text-[10px] text-[#A8A096] uppercase tracking-[0.2em] leading-none mb-1">
                      {authState.user ? 'Access Terminal' : 'Sign In / Sign Up'}
                    </span>
                    <span className="text-[12px] font-semibold text-[#F1EADF] truncate">
                      {authState.user ? authState.user.email : 'to unlock more usage'}
                    </span>
                  </div>
                </button>
              </div>

              <style
                dangerouslySetInnerHTML={{
                  __html: `
                .sidebar-scrollbar::-webkit-scrollbar {
                  width: 0px;
                }
              `,
                }}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={() => setShowAuthModal(false)}
      />

      <AnimatePresence>
        {open && hoveredProject && hoveredProject.id !== selectedProject?.id && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, x: -12 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.96, x: -12 }}
            transition={{ type: 'spring', damping: 22, stiffness: 220 }}
            className="fixed left-[350px] md:left-[380px] pointer-events-none z-[100] hidden md:block"
            style={{ top: '25vh' }}
          >
            <div className="relative w-[320px] aspect-square overflow-hidden rounded-[4px] border border-[#37332E] bg-[#191816]">
              <img
                src={hoveredProject.posterUrl || hoveredProject.coverUrl || hoveredProject.imageUrl}
                alt={hoveredProject.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#12110F] via-[#12110F]/30 to-transparent" />

              <div className="absolute bottom-5 left-5 right-5">
                <div className="flex flex-wrap gap-2 mb-3">
                  {hoveredProject.technologies.slice(0, 3).map((tech) => (
                    <span
                      key={tech}
                      className="font-mono text-[10px] px-2 py-1 rounded-[3px] border border-[#37332E] bg-[#12110F]/60 uppercase tracking-[0.12em] text-[#A8A096]"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
                <h4 className="text-xl font-black tracking-[-0.03em] text-[#F1EADF] leading-tight">
                  {hoveredProject.title}
                </h4>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default SidebarDrawer;
