import React, { Suspense, useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { Project, ProjectYear } from '../types';
import { prefetchRoute } from '../lib/routePrefetch';

const loadSidebarDrawer = () => import('./SidebarDrawer');
const SidebarDrawer = React.lazy(loadSidebarDrawer);

let drawerPrefetched = false;
const prefetchDrawer = () => {
    if (drawerPrefetched) return;
    drawerPrefetched = true;
    loadSidebarDrawer().catch(() => {
        drawerPrefetched = false;
    });
};

interface SidebarV2Props {
    projectData: ProjectYear[];
    selectedProject: Project | null;
    onSelectProject: (project: Project) => void;
    onGoHome: () => void;
}

/**
 * Function: SidebarV2 - called from Layout in App.tsx to render the site-wide
 * top header ("Yanqing Jiang." opens the lazy navigation drawer; right-side
 * links provide crawlable navigation). The drawer + Framer Motion + AuthModal
 * stay in SidebarDrawer.tsx so the landing bundle loads zero drawer JS until
 * the visitor hovers/focuses/clicks the menu button.
 */
const SidebarV2: React.FC<SidebarV2Props> = ({
    projectData,
    selectedProject,
    onSelectProject,
    onGoHome
}) => {
    const location = useLocation();
    const [open, setOpen] = useState(false);
    const [drawerMounted, setDrawerMounted] = useState(false);

    const openDrawer = useCallback(() => {
        setDrawerMounted(true);
        setOpen(true);
    }, []);

    const closeDrawer = useCallback(() => {
        setOpen(false);
    }, []);

    // Close the drawer on any route change (blog links, back button, deep nav).
    useEffect(() => {
        setOpen(false);
    }, [location.pathname]);

    // Escape closes the drawer.
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    return (
        <>
            {/* 1. TOP HEADER — a single wordmark. First click opens the drawer;
                the drawer repeats the wordmark at the same spot, and clicking it
                there (menu expanded) returns to the landing page. */}
            <header className="z-50 shrink-0 border-b border-[#37332E] bg-[#12110F]" style={{ colorScheme: 'dark' }}>
                <nav className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 min-[390px]:px-6 lg:px-10" aria-label="Primary">
                    <button
                        type="button"
                        onClick={openDrawer}
                        onMouseEnter={prefetchDrawer}
                        onFocus={prefetchDrawer}
                        aria-label="Open menu"
                        aria-expanded={open}
                        className="group flex min-h-[44px] shrink-0 items-center text-[16px] font-black tracking-[-0.03em] text-[#F1EADF] transition-colors hover:text-white"
                    >
                        Yanqing Jiang<span className="text-[#F04A32] transition-transform duration-200 group-hover:scale-125">.</span>
                    </button>
                    {/* Crawlable primary links (real <a href>) — the drawer above is
                        JS-only, so these are what crawlers and no-JS agents follow. */}
                    <div className="flex items-center gap-1 sm:gap-2">
                        <a
                            href="/#work"
                            className="hidden md:inline-flex min-h-[44px] items-center px-2 text-[14px] font-medium text-[#A8A096] transition-colors hover:text-[#F1EADF]"
                        >
                            Work
                        </a>
                        <Link
                            to="/homer"
                            onMouseEnter={() => prefetchRoute('/homer')}
                            onFocus={() => prefetchRoute('/homer')}
                            className={`hidden sm:inline-flex min-h-[44px] items-center px-2 text-[14px] font-medium transition-colors hover:text-[#F1EADF] ${location.pathname === '/homer' ? 'text-[#F1EADF]' : 'text-[#A8A096]'}`}
                        >
                            Homer
                        </Link>
                        <Link
                            to="/blog"
                            onMouseEnter={() => prefetchRoute('/blog')}
                            onFocus={() => prefetchRoute('/blog')}
                            className={`inline-flex min-h-[44px] items-center px-2 text-[14px] font-medium transition-colors hover:text-[#F1EADF] ${location.pathname.startsWith('/blog') ? 'text-[#F1EADF]' : 'text-[#A8A096]'}`}
                        >
                            Writing
                        </Link>
                        <Link
                            to="/consult"
                            onMouseEnter={() => prefetchRoute('/consult')}
                            onFocus={() => prefetchRoute('/consult')}
                            className="ml-1 inline-flex min-h-[40px] items-center rounded-[4px] bg-[#F04A32] px-3 sm:px-4 text-[14px] font-semibold text-[#12110F] transition-colors hover:bg-[#D63B27] whitespace-nowrap"
                        >
                            Book a call
                        </Link>
                    </div>
                </nav>
            </header>

            {drawerMounted && (
                <Suspense fallback={null}>
                    <SidebarDrawer
                        open={open}
                        onClose={closeDrawer}
                        projectData={projectData}
                        selectedProject={selectedProject}
                        onSelectProject={onSelectProject}
                        onGoHome={onGoHome}
                        onPrefetchRoute={prefetchRoute}
                    />
                </Suspense>
            )}
        </>
    );
};

export default SidebarV2;
