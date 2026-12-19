// Public, prospect-facing figures. Enterprise and training figures were supplied
// by Yanqing (2026-12-18); "automated runs / month" comes from Homer's own job
// log. Never invent or inflate these.
export type OfferFigure = { value: string; label: string };

export const offerFigures = {
    enterprise: [
        { value: '4,000+', label: 'hours saved' },
        { value: '800+', label: 'active enterprise users' },
        { value: 'Azure + AWS', label: 'deployed in production' },
    ],
    personal: [
        { value: '4,600', label: 'automated runs / month' },
        { value: '1M+', label: 'conversations remembered' },
        { value: '25+', label: 'users' },
    ],
    training: [
        { value: '400+', label: 'audience members' },
        { value: '100+', label: 'hours of training and counting' },
        { value: '4.8', label: 'star rating' },
    ],
} satisfies Record<string, OfferFigure[]>;

export type Offer = keyof typeof offerFigures;
