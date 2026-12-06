import React from 'react';
import { HOMER_THEME } from '../theme';

// Hero — Immediate brand centerpiece + LIVE badge + working anchor CTA.
//
// The LIVE badge states the launch month rather than a stale day-count from
// public/homer/metrics.json (which stopped refreshing in May 2026).

const LIVE_SINCE_LABEL = 'since Nov 2025';

export interface HeroProps {
  onTryHomer?: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onTryHomer }) => {
  const handleTryClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (onTryHomer) {
      onTryHomer();
      return;
    }
    const target = document.getElementById('architecture');
    if (target) {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  return (
    <section
      className="relative min-h-[calc(100svh-65px)] flex flex-col items-center justify-center px-4 md:px-12 py-20 md:py-24 overflow-hidden"
      style={{ background: HOMER_THEME.bg }}
    >
      {/* Scoped keyframes for the LIVE pulse and short hero entrance.
          Default rendered state is fully visible without JS; animations are
          disabled under prefers-reduced-motion. */}
      <style>{`
        @keyframes homer-pulse-ring {
          0%   { transform: scale(1);   opacity: 0.55; }
          100% { transform: scale(2.6); opacity: 0;    }
        }
        @keyframes homer-hero-enter {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .homer-pulse-ring {
          animation: homer-pulse-ring 2s cubic-bezier(0, 0, 0.2, 1) infinite;
        }
        .homer-hero-enter {
          animation: homer-hero-enter 450ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .homer-hero-enter-delay {
          animation: homer-hero-enter 480ms cubic-bezier(0.16, 1, 0.3, 1) 80ms both;
        }
        @media (prefers-reduced-motion: reduce) {
          .homer-pulse-ring,
          .homer-hero-enter,
          .homer-hero-enter-delay {
            animation: none;
          }
        }
      `}</style>

      {/* Subtle warm radial glow behind the brand centerpiece */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 58% 44% at 50% 48%, rgba(212, 160, 86, 0.08), transparent 72%)',
        }}
      />

      {/* LIVE server-status badge — clears the 65px site header; stays anchored
          in the Hero on mobile/tablet so it never overlaps scrolled copy or the
          sticky Architecture strip, and fixes to top-right gutter on desktop. */}
      <div
        className="absolute top-5 right-4 lg:fixed lg:top-20 lg:right-6 z-40 flex items-center gap-2 rounded-full border px-3 py-1.5 backdrop-blur-md"
        style={{
          background: 'rgba(11, 20, 14, 0.82)',
          borderColor: 'rgba(34, 197, 94, 0.32)',
        }}
      >
        <span className="relative inline-block h-2 w-2">
          <span
            className="homer-pulse-ring absolute inset-0 rounded-full"
            style={{ background: '#22c55e' }}
          />
          <span
            className="absolute inset-0 rounded-full"
            style={{ background: '#22c55e', boxShadow: '0 0 6px rgba(34, 197, 94, 0.6)' }}
          />
        </span>
        <span
          className="text-[11px] uppercase tracking-[0.16em]"
          style={{ fontFamily: HOMER_THEME.fontMono, color: '#4ade80' }}
        >
          Live
        </span>
        <span className="text-[11px] opacity-50" style={{ color: '#4ade80' }}>
          ·
        </span>
        <span
          className="text-[11px] uppercase tracking-[0.16em]"
          style={{ fontFamily: HOMER_THEME.fontMono, color: '#4ade80' }}
        >
          {LIVE_SINCE_LABEL}
        </span>
      </div>

      {/* Brand centerpiece — renders immediately in prerendered HTML. */}
      <div className="homer-hero-enter relative flex flex-col items-center gap-4">
        <pre
          aria-hidden="true"
          className="m-0 text-[10px] md:text-sm leading-[1.2] select-none"
          style={{
            color: HOMER_THEME.accent,
            fontFamily: HOMER_THEME.fontMono,
            filter: `drop-shadow(0 0 10px ${HOMER_THEME.accentGlow})`,
          }}
        >
{`  ▒▒▒▒▒  ▒▒▒  ▒    ▒  ▒▒▒▒▒  ▒▒▒▒
  ▒   ▒ ▒   ▒ ▒▒▒▒▒▒▒ ▒      ▒   ▒
  ▒   ▒ ▒   ▒ ▒  ▒  ▒ ▒▒▒▒▒  ▒▒▒▒
  ▒   ▒ ▒   ▒ ▒  ▒  ▒ ▒      ▒  ▒
  ▒   ▒  ▒▒▒  ▒     ▒ ▒▒▒▒▒  ▒   ▒`}
        </pre>
        <h1
          className="text-5xl md:text-6xl font-normal leading-none tracking-tight"
          style={{ fontFamily: HOMER_THEME.fontSerif, color: HOMER_THEME.text }}
        >
          Homer.
        </h1>
        <p
          className="text-center italic font-light text-lg md:text-xl max-w-[24ch] leading-tight"
          style={{ fontFamily: HOMER_THEME.fontSerif, color: HOMER_THEME.textMuted }}
        >
          An OS for one user &mdash; me.
        </p>
      </div>

      {/* Primary CTA — real anchor to #architecture, smoothly scrolled via Lenis when active. */}
      <div className="homer-hero-enter-delay relative mt-10 flex gap-4">
        <a
          href="#architecture"
          onClick={handleTryClick}
          className="inline-flex min-h-[48px] items-center justify-center px-8 py-3 rounded-full text-base font-medium whitespace-nowrap transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8e4dc] focus-visible:ring-offset-4 focus-visible:ring-offset-[#0b0a08]"
          style={{
            background: HOMER_THEME.accent,
            color: HOMER_THEME.bg,
            fontFamily: HOMER_THEME.fontSerif,
            boxShadow: `0 0 20px ${HOMER_THEME.accentSoft}`,
          }}
        >
          Try Homer →
        </a>
      </div>
    </section>
  );
};

export default Hero;
