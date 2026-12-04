/**
 * ShareReadingCard — share loop for a finished Fortune reading.
 *
 * Result URLs (/project/fortune-agent/<function>/<fortune_id>) replay from the
 * backend, so the link itself is the shareable artifact. Web Share API where
 * available (mobile), copy-link fallback elsewhere. Also carries the soft
 * "build an agent like this" consulting link that the demo previously lacked.
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { OBS_MEMORY_STRIP, OBSERVATORY_MONO } from '../designTokens';

interface ShareReadingCardProps {
  headline?: string;
}

export const ShareReadingCard: React.FC<ShareReadingCardProps> = ({ headline }) => {
  const [copied, setCopied] = useState(false);

  const onShare = async () => {
    if (typeof window === 'undefined') return;
    const url = window.location.href;
    const text = headline
      ? `${headline} — my BaZi reading from the Fortune Agent on yanqing.app`
      : 'My BaZi reading from the Fortune Agent on yanqing.app';
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ title: 'Fortune Agent reading', text, url });
        return;
      } catch {
        /* dismissed or unsupported payload: fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link', url);
    }
  };

  return (
    <div className={`${OBS_MEMORY_STRIP} px-4 py-3`}>
      <div
        className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9fb3a8]"
        style={{ fontFamily: OBSERVATORY_MONO }}
      >
        Share this reading
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onShare}
          className="min-h-11 rounded-lg border border-white/15 bg-white/[0.04] px-3 text-[12px] font-semibold text-slate-100 hover:bg-white/[0.08]"
        >
          {copied ? 'Link copied' : 'Share link'}
        </button>
        <Link
          to="/project/fortune-agent/explore"
          className="min-h-11 inline-flex items-center text-[12px] text-slate-400 hover:text-white"
        >
          Get another reading →
        </Link>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
        Built by Yanqing Jiang.{' '}
        <Link to="/consult?path=enterprise" className="text-slate-300 underline underline-offset-2 hover:text-white">
          Build an agent like this
        </Link>
      </p>
    </div>
  );
};

export default ShareReadingCard;
