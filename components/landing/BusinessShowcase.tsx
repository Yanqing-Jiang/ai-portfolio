import PrimaryCTA from './PrimaryCTA';
import { Link } from 'react-router-dom';

const problems = [
    [<>I have AI. Why am I still <span className="text-[#FF6259]">explaining my business</span> to it?</>,
     'I’ll help you build a semantic layer that gives your AI the context you keep having to repeat. It connects your data to the metrics you use, the rules you follow and the people responsible for each part of the business.',
     'When an issue comes up, your AI can trace what changed, identify who owns it and propose an action plan that ranks fixes by their estimated business impact.',
     '/supreme-metric', 'Explore Supreme Metric'],
    [<>My team spends <span className="whitespace-nowrap text-[#FF6259]">10+ hours</span> building reports.</>,
     'Give me the report that eats up your week. I’ll build an AI workflow that pulls from your existing systems, reconciles the numbers and drafts the report in the format your team already uses.',
     'You get a draft before your weekly meeting, with changes explained and questionable figures flagged for review.',
     '/project/agent-to-ui', 'Explore Agent to UI'],
    [<>I have dashboards, but now I have <span className="text-[#FF6259]">more questions</span>.</>,
     'I’ll build an AI analyst that answers questions using your own data. Ask “Why are we behind our revenue target this month?” and you’ll see which products, customers or regions account for the biggest gaps.',
     'Ask “How much of the shortfall comes from fewer orders versus smaller orders?” and get the breakdown while your team is still deciding what to do next.',
     '/project/next-gen-analytics-agent', 'Explore Next Gen Analytics (Agents)'],
    [<>We catch <span className="text-[#FF6259]">expensive mistakes</span> too late.</>,
     'I’ll build AI checks into your approval process so your team can catch costly errors while there’s still time to act.',
     'If an invoice looks like a duplicate, the right team member automatically gets an alert before payment, with both invoices side by side, the amount at risk and what to verify.',
     '/project/llm-invoice-processor', 'See how the LLM Invoice Processor flags discrepancies'],
] as const;

export default function BusinessShowcase() {
    return <section aria-labelledby="business-heading" className="border-y border-[#37332E] bg-[#191816] text-[#F1EADF]">
        <div className="mx-auto max-w-[1280px] px-4 py-14 min-[390px]:px-6 lg:px-10 lg:py-24">
            <div className="grid gap-8 lg:grid-cols-[2fr_3fr] lg:gap-16">
                <div>
                    <h2 id="business-heading" className="max-w-[14ch] text-[clamp(36px,4vw,60px)] font-bold leading-[1.04] tracking-[-0.04em]">What’s costing you time or money<span className="text-[#F04A32]">?</span></h2>
                </div>
                <div>{problems.map(([title, outcome, benefit, href, label], i) =>
                    <details key={href} open={i === 0} className="group border-b border-[#45413C]">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-xl font-semibold hover:text-white [&::-webkit-details-marker]:hidden">
                            <span>{title}</span>
                            <svg aria-hidden="true" className="size-5 shrink-0 text-[#FA795F]" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                <path d="M3 10h14" />
                                <path className="group-open:hidden" d="M10 3v14" />
                            </svg>
                        </summary>
                        <div className="pb-6 leading-relaxed text-[#C4BDB5]">
                            <p>{outcome}</p><p className="mt-3">{benefit}</p>
                            <Link className="mt-4 inline-block font-semibold text-[#FA927E] hover:underline" to={href}>{label} →</Link>
                        </div>
                    </details>)}</div>
            </div>
            <div className="mt-14 grid gap-7 border-t border-[#45413C] pt-8 md:grid-cols-3">
                {[
                    ['01', 'Free 30-minute call', 'We choose one problem and agree on what a good result looks like.'],
                    ['02', 'Pilot', 'After the call, I send a scope and fixed quote for your approval. We test one workflow against today’s baseline.'],
                    ['03', 'Rollout', 'If the pilot works, we expand it, train the team and track the results together.'],
                ].map(([n, title, body]) => <div key={n}>
                    <h3 className="font-semibold"><span className="mr-3 font-mono text-[#FA795F]">{n}</span>{title}</h3>
                    <p className="mt-2 leading-relaxed text-[#C4BDB5]">{body}</p>
                </div>)}
            </div>
            <PrimaryCTA className="mt-8" to="/consult?path=enterprise">Discuss your workflow</PrimaryCTA>
        </div>
    </section>;
}
