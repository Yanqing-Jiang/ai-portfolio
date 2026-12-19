// Each figure is sourced (Yanqing's track record; Homer's own records for
// Personal Agent OS). Never invent figures — this is public, prospect-facing copy.
export type OfferFigure = {
    value: number;
    prefix?: '$';
    suffix?: '+' | 'M';
    label: string;
    detail?: string;
};

export const offerFigures = {
    enterprise: [
        { value: 4000, suffix: '+', label: 'hours automated' },
        { value: 150, prefix: '$', suffix: 'M', label: 'decisions influenced' },
        { value: 3, label: 'cloud AI stacks', detail: 'Azure, GCP, AWS' },
    ],
    // Homer, last 30 days.
    personal: [
        { value: 4600, label: 'automated runs / month' },
        { value: 4100, label: 'conversations remembered' },
        { value: 25, label: 'recurring jobs' },
    ],
    training: [
        { value: 6, label: 'agent tools covered' },
        { value: 4, label: 'session series delivered' },
        // TODO(Yanqing): third verified training figure
    ],
} satisfies Record<string, OfferFigure[]>;

export type Offer = keyof typeof offerFigures;
