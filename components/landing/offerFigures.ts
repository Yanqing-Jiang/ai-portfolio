// Public, prospect-facing figures. Enterprise and training figures were supplied
// by Yanqing (2026-12-18); "automated runs / month" comes from Homer's own job
// log. Never invent or inflate these.
export type OfferFigure = { value: string; label: string };

export const offerFigures = {
    enterprise: [
        { value: '800+', label: 'active enterprise users' },
        { value: 'Azure Databricks', label: 'deployed' },
        { value: 'AWS AgentCore', label: 'deployed' },
    ],
    personal: [
        { value: '4,600', label: 'automated runs / month' },
        { value: '1M+', label: 'conversations remembered' },
        { value: '25', label: 'daily jobs' },
    ],
    training: [
        { value: '100+', label: 'audience members' },
        { value: '40+', label: 'trainings and counting' },
        { value: '4.8', label: 'star rating' },
    ],
} satisfies Record<string, OfferFigure[]>;

export type Offer = keyof typeof offerFigures;
