import React from 'react';
import { HOMER_THEME } from '../theme';

// Why — three Before/After couplets demonstrating why Homer exists.
//
// Mobile-first card design: each Before/After pair is a self-contained unit
// with a recessed muted Before zone and a warm-gold-accented After zone so the
// transformation reads at a glance at 360-430px widths and scales cleanly into
// a side-by-side split on desktop (>=1024px).
//
// Copy is verbatim in the owner's voice; sequence is deliberately memory-first:
// bookmarks, remembered preferences, and phone escalation.

interface Pair {
  before: string;
  after: string;
}

const PAIRS: ReadonlyArray<Pair> = [
  {
    before: 'My X bookmarks were where articles remained unread.',
    after: "Homer hands me the insights, based on what I'd care about.",
  },
  {
    before: 'I copy & pasted my style prompts into every new chat window.',
    after: 'It remembered my preferences. Applied them without mentioning.',
  },
  {
    before: "Critical alerts buried in an inbox I'd check tomorrow.",
    after: 'Homer calls my phone and we talk it through.',
  },
];

export const Why: React.FC = () => {
  return (
    <section
      id="why"
      data-homer-section="why"
      aria-labelledby="why-heading"
      className="relative py-16 md:py-24 lg:py-32 px-4 md:px-12"
    >
      <div className="relative max-w-5xl mx-auto">
        <header className="mb-10 md:mb-14">
          <p
            className="text-[13px] tracking-[0.26em] uppercase mb-4 md:mb-5"
            style={{ fontFamily: HOMER_THEME.fontMono, color: HOMER_THEME.accent }}
          >
            Why
          </p>
          <h2
            id="why-heading"
            className="text-[2rem] sm:text-4xl md:text-5xl leading-[1.12] tracking-tight font-medium max-md:[text-wrap:balance] md:max-w-[780px]"
            style={{
              fontFamily: HOMER_THEME.fontSerif,
              color: HOMER_THEME.text,
            }}
          >
            There are 1000s of AI Agents out there. This one works for ME.
          </h2>
        </header>

        <ol className="space-y-5 md:space-y-6" aria-label="Before and after Homer">
          {PAIRS.map((pair, index) => (
            <li
              key={index}
              className="rounded-2xl border border-[rgba(232,228,220,0.10)] hover:border-[rgba(212,160,86,0.32)] overflow-hidden grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] transition-colors duration-200 motion-reduce:transition-none"
              style={{
                background: HOMER_THEME.bgSoft,
              }}
            >
              {/* BEFORE — recessed, muted baseline */}
              <div
                className="p-5 sm:p-6 lg:p-8 flex flex-col justify-center"
                style={{ background: 'rgba(11, 10, 8, 0.48)' }}
              >
                <div className="flex items-center gap-2 mb-2.5">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ background: 'rgba(154, 148, 137, 0.6)' }}
                  />
                  <span
                    className="text-[13px] uppercase tracking-[0.16em] font-medium"
                    style={{ fontFamily: HOMER_THEME.fontMono, color: HOMER_THEME.textMuted }}
                  >
                    Before
                  </span>
                </div>
                <p
                  className="text-base lg:text-[1.0625rem] leading-[1.55]"
                  style={{ color: HOMER_THEME.textMuted }}
                >
                  {pair.before}
                </p>
              </div>

              {/* AFTER — elevated warm-gold accent surface */}
              <div
                className="relative p-5 sm:p-6 lg:p-8 flex flex-col justify-center border-t lg:border-t-0 lg:border-l"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(212, 160, 86, 0.12) 0%, rgba(212, 160, 86, 0.03) 65%, rgba(20, 18, 16, 0.15) 100%)',
                  borderColor: 'rgba(212, 160, 86, 0.22)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-0 bottom-0 w-[3px]"
                  style={{
                    background: `linear-gradient(180deg, ${HOMER_THEME.accent}, rgba(212, 160, 86, 0.35))`,
                  }}
                />
                <div className="flex items-center gap-2 mb-2.5">
                  <span
                    aria-hidden="true"
                    className="text-[13px] leading-none lg:hidden"
                    style={{ fontFamily: HOMER_THEME.fontMono, color: HOMER_THEME.accent }}
                  >
                    ↓
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden lg:inline text-[13px] leading-none"
                    style={{ fontFamily: HOMER_THEME.fontMono, color: HOMER_THEME.accent }}
                  >
                    →
                  </span>
                  <span
                    className="text-[13px] uppercase tracking-[0.16em] font-semibold"
                    style={{ fontFamily: HOMER_THEME.fontMono, color: HOMER_THEME.accent }}
                  >
                    After
                  </span>
                </div>
                <p
                  className="text-[1.1875rem] sm:text-[1.25rem] lg:text-[1.3125rem] leading-[1.38] font-normal"
                  style={{
                    fontFamily: HOMER_THEME.fontSerif,
                    color: '#f4f0e8',
                  }}
                >
                  {pair.after}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-12 md:mt-16 flex flex-col items-start">
          <span
            aria-hidden="true"
            className="block w-12 h-px mb-5"
            style={{ background: 'rgba(212, 160, 86, 0.45)' }}
          />
          <p
            className="italic leading-tight"
            style={{
              fontFamily: HOMER_THEME.fontSerif,
              color: HOMER_THEME.accent,
              fontSize: 'clamp(1.75rem, 5vw, 2.5rem)',
            }}
          >
            I&rsquo;m asleep. Homer isn&rsquo;t.
          </p>
        </div>
      </div>
    </section>
  );
};

export default Why;
