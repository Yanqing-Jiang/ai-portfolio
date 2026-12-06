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
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed inset-0 z-[60] bg-[#12110F]/70 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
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
                  <div className="flex flex-col gap-4 py-1">
                    {projectData.map(({ year, projects, label }) => {
                      const isCollapsed = collapsedYears[year];
                      return (
                        <div key={year} className="mb-1">
                          <div
                            onClick={() => toggleYear(year)}
                            className="flex items-center justify-between mb-3 group/header cursor-pointer"
                          >
                            <div className="flex items-baseline gap-2">
                              <h3 className={`font-black tracking-[-0.03em] text-[#F1EADF] ${year === 2021 ? 'text-[15px]' : 'text-xl'}`}>
                                {year === 2021 ? 'Pre-AI Projects' : year}
                              </h3>
                              {year !== 2021 && label && (
                                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A8A096] truncate max-w-[150px]">
                                  {label}
                                </span>
                              )}
                            </div>
                            <ChevronDown
                              className={`w-4 h-4 text-[#A8A096] transition-transform duration-300 group-hover/header:text-[#F1EADF] ${isCollapsed ? '-rotate-90' : 'rotate-0'}`}
                            />
                          </div>

                          <AnimatePresence>
                            {!isCollapsed && (
                              <motion.ul
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.3, ease: 'easeInOut' }}
                                className="relative space-y-0.5 border-l border-[#37332E] ml-1 pl-4 overflow-hidden"
                              >
                                {projects.map((project, idx) => {
                                  const isActive = selectedProject?.id === project.id;
                                  const targetPath = projectCanonicalPath(project.canonicalId ?? project.id);
                                  return (
                                    <motion.li
                                      key={project.id}
                                      initial={{ opacity: 0, x: -8 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      transition={{ delay: idx * 0.03 }}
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
                                          group/link relative block py-1.5 px-3 -ml-px rounded-[4px] transition-colors duration-200
                                          ${isActive ? 'bg-[#191816]' : 'hover:bg-[#191816]'}
                                        `}
                                      >
                                        {isActive && (
                                          <motion.div
                                            layoutId="active-pill"
                                            className="absolute left-[-1px] top-1 bottom-1 w-0.5 bg-[#F04A32]"
                                            transition={{ type: 'spring', damping: 20, stiffness: 260 }}
                                          />
                                        )}
                                        <span
                                          className={`text-[14px] font-medium tracking-tight transition-colors duration-200 block ${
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
                        </div>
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
