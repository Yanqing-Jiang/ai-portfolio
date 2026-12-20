import { Link } from 'react-router-dom';

const problems = [
    ['Sales are up. Why are margins down?',
     'I compare sales, discounts and product costs by SKU. You get a breakdown of the margin change, the records behind it and a short list of actions for Finance to verify.',
     'Track the value of confirmed issues and the margin actually recovered.'],
    ['My team spends Monday building reports.',
     'I connect recurring exports, check totals against the source and build the weekly deck. Your analyst gets a draft with exceptions flagged for review.',
     'Compare preparation time and corrections over four reporting cycles.'],
    ['Three dashboards give me three answers.',
     'I trace a disputed metric to its sources and reconcile the filters, dates and definitions. You get one documented calculation with an owner and a check for future discrepancies.',
     'Count mismatches and time spent reconciling each month.'],
    ['We catch expensive mistakes too late.',
     'I check incoming records against your business rules and route unusual items to the right person with supporting evidence and a deadline.',
     'Track time to detection, missed issues and false alarms.'],
];

export default function BusinessShowcase() {
    return <section aria-labelledby="business-heading" className="border-y border-[#37332E] bg-[#191816] text-[#F1EADF]">
        <div className="mx-auto max-w-[1280px] px-4 py-14 min-[390px]:px-6 lg:px-10 lg:py-24">
            <div className="grid gap-8 lg:grid-cols-[2fr_3fr] lg:gap-16">
                <div>
                    <h2 id="business-heading" className="max-w-[14ch] text-[clamp(36px,4vw,60px)] font-bold leading-[1.04] tracking-[-0.04em]">What’s costing you time or money<span className="text-[#F04A32]">?</span></h2>
                    <p className="mt-5 max-w-sm leading-relaxed text-[#C4BDB5]">Pick a problem to see what I’d deliver and how we’d measure the result.</p>
                </div>
                <div>{problems.map(([title, outcome, measure], i) =>
                    <details key={title} open={i === 0} className="group border-b border-[#45413C]">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-xl font-semibold hover:text-white [&::-webkit-details-marker]:hidden">
                            {title}<span aria-hidden className="text-2xl text-[#FA795F] group-open:rotate-45">+</span>
                        </summary>
                        <div className="pb-6 leading-relaxed text-[#C4BDB5]">
                            <p>{outcome}</p><p className="mt-3">{measure}</p>
                            {i === 0 && <Link className="mt-4 inline-block font-semibold text-[#FA927E] hover:underline" to="/supreme-metric#margin">Explore a sample margin review →</Link>}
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
            <Link className="mt-8 inline-block rounded bg-[#F1EADF] px-5 py-3 font-semibold text-[#191816] hover:bg-white" to="/consult?path=enterprise">Discuss your workflow →</Link>
        </div>
    </section>;
}
