import React from 'react';
import { Link } from 'react-router-dom';
import { CONTACT_EMAIL, OFFERS } from '../../lib/offers';

/*
 * TrainingPage — DRAFT landing page for the hands-on training offer
 * (PLAN.md Phase 2 / traffic-distribution.md item #1, target query
 * "claude code training for teams").
 *
 * Deliberately NOT routed: App.tsx has no /training route, nothing links here,
 * and prerender never sees it. Decision 13 — new pages need Yanqing's review
 * before they go live.
 * DEBT: no price, duration or session-size figures yet (none are on record);
 * add them and a /training route in App.tsx + prerender route list once
 * Yanqing approves the copy.
 *
 * Visual system matches the landing page: bg #12110F, surface #191816,
 * bone #F1EADF, muted #A8A096, hairline #37332E, vermilion #F04A32.
 */

const AGENDA: Array<{ title: string; body: string }> = [
  {
    title: 'Context, not prompts',
    body: 'Write the context file your agent reads every session: conventions, definitions, the things a new hire gets wrong. This is where most of the quality comes from.',
  },
  {
    title: 'Skills for repeat work',
    body: 'Turn the tasks your team does every week into SKILL.md playbooks the agent follows step by step, instead of improvising.',
  },
  {
    title: 'Tools and data, safely',
    body: 'Connect the agent to your repos, databases and docs through MCP and CLIs, with read-only defaults and clear limits.',
  },
  {
    title: 'Delegation',
    body: 'Split work across agents and models: what to hand off, how to review it, and when a second model should check the first.',
  },
  {
    title: 'Checking the work',
    body: 'A small set of known-good answers that runs after every change, so you find drift before your stakeholders do.',
  },
];

const FAQ: Array<{ q: string; a: string }> = [
  {
    q: 'Which tools do you cover?',
    a: 'The ones your team already has: Claude Code, Codex, GitHub Copilot, and agent frameworks such as OpenClaw. The habits transfer between tools; the session uses yours.',
  },
  {
    q: 'Does my team need to be engineers?',
    a: 'No. I run analytics for a living, and much of the material comes from analysis work, not software. If your team works in SQL, spreadsheets or documents, it applies.',
  },
  {
    q: 'Do you work on our code and data?',
    a: 'Yes. The point is to leave with a setup that works on your real work: your repo, your context file, your first skills. Access stays on your side and read-only by default.',
  },
  {
    q: 'How do we start?',
    a: 'Book a free 30-minute call. Tell me who the training is for and what should be different afterward, and I will propose a format.',
  },
];

const sectionClass = 'border-t border-[#37332E] py-12 sm:py-16';
const h2Class = 'text-[24px] sm:text-[28px] font-black tracking-[-0.03em] text-[#F1EADF]';

export const TrainingPage: React.FC = () => {
  const offer = OFFERS.training;
  return (
    <div className="min-h-screen bg-[#12110F] text-[#F1EADF] antialiased" style={{ colorScheme: 'dark' }}>
      <div className="mx-auto max-w-[880px] px-4 min-[390px]:px-6 lg:px-10">
        <section className="pt-10 pb-12 sm:pt-16 sm:pb-16">
          <p className="font-mono text-[12px] uppercase tracking-[0.2em] text-[#F04A32]">{offer.name}</p>
          <h1 className="mt-4 text-[36px] sm:text-[56px] font-black leading-[1.02] tracking-[-0.04em]">
            Claude Code and Codex training for your team, on your codebase<span className="text-[#F04A32]">.</span>
          </h1>
          <p className="mt-6 max-w-[60ch] text-[17px] leading-[1.6] text-[#A8A096]">
            Hands-on sessions on the tools your team already pays for. Not a tour of features: we set up the context,
            skills and checks that make an agent useful on your actual work, and your team leaves with that setup running.
          </p>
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
        </section>

        <section className={sectionClass}>
          <h2 className={h2Class}>
            Why most teams stall<span className="text-[#F04A32]">.</span>
          </h2>
          <p className="mt-6 text-[16px] leading-[1.7] text-[#A8A096]">
            When I run AI trainings, the first questions are almost always about tools: which one to learn, whose prompt
            library to copy, which model is best. Same models, same tools, wildly different results. The difference is how
            people work with them, and that is what these sessions change.
          </p>
          <p className="mt-4 text-[16px] leading-[1.7] text-[#A8A096]">
            <Link to="/blog/the-gap-is-you-why-most-people-will-never-get-good-at-ai" className="text-[#F1EADF] underline decoration-[#37332E] underline-offset-4 hover:decoration-[#F04A32]">
              More on that in The Gap Is You
            </Link>
            .
          </p>
        </section>

        <section className={sectionClass}>
          <h2 className={h2Class}>
            What we cover<span className="text-[#F04A32]">.</span>
          </h2>
          <ol className="mt-8 space-y-6">
            {AGENDA.map((item, i) => (
              <li key={item.title} className="flex gap-4">
                <span className="font-mono text-[13px] text-[#F04A32]" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className="text-[18px] font-bold tracking-[-0.02em] text-[#F1EADF]">{item.title}</h3>
                  <p className="mt-2 text-[15px] sm:text-[16px] leading-[1.6] text-[#A8A096]">{item.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={sectionClass}>
          <h2 className={h2Class}>
            Taught by someone who runs it daily<span className="text-[#F04A32]">.</span>
          </h2>
          <ul className="mt-6 space-y-3">
            {[
              'Homer, my personal agent system, has run since November 2025 across four executors, with Codex and Claude Code as the primary ones, and 24 scheduled jobs.',
              'At work I build analytics agents on the same patterns: skills, governed data and human-in-the-loop checks.',
              'Everything in the agenda is something I use, not something I read about.',
            ].map((line) => (
              <li key={line} className="flex gap-3 text-[15px] sm:text-[16px] leading-[1.6] text-[#A8A096]">
                <span className="mt-[0.7em] h-1.5 w-1.5 shrink-0 bg-[#F04A32]" aria-hidden="true" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-1">
            <Link to="/homer" className="inline-flex min-h-[44px] items-center text-[14px] text-[#A8A096] transition-colors hover:text-[#F1EADF]">
              See Homer →
            </Link>
            <Link to="/blog/dont-build-agents-build-skill" className="inline-flex min-h-[44px] items-center text-[14px] text-[#A8A096] transition-colors hover:text-[#F1EADF]">
              Read: Don’t Build Agents, Build Skill →
            </Link>
          </div>
        </section>

        <section className={sectionClass}>
          <h2 className={h2Class}>
            Questions<span className="text-[#F04A32]">.</span>
          </h2>
          <div className="mt-8 divide-y divide-[#37332E] border-y border-[#37332E]">
            {FAQ.map((item) => (
              <div key={item.q} className="py-6">
                <h3 className="text-[16px] font-semibold text-[#F1EADF]">{item.q}</h3>
                <p className="mt-2 text-[15px] leading-[1.6] text-[#A8A096]">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default TrainingPage;
