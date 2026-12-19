import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import OfferCard from '@/components/landing/OfferCard';

const expected = {
    enterprise: [['4,000+', 'hours saved'], ['800+', 'active enterprise users'], ['Azure + AWS', 'deployed in production']],
    personal: [['4,600', 'automated runs / month'], ['1M+', 'conversations remembered'], ['25+', 'users']],
    training: [['400+', 'audience members'], ['100+', 'hours of training and counting'], ['4.8', 'star rating']],
};

it.each(Object.keys(expected) as (keyof typeof expected)[])(
    '%s card prerenders three ledger rows outside the link name',
    (offer) => {
        const root = document.createElement('div');
        root.innerHTML = renderToString(
            <MemoryRouter>
                <OfferCard offer={offer} to="/consult" title="Offer" description="Details" />
            </MemoryRouter>,
        );
        const layer = root.querySelector('.proof-layer[aria-hidden="true"]')!;
        const rows = Array.from(layer.querySelectorAll('.proof-figure'), (row) => [
            row.querySelector('strong')!.textContent,
            row.querySelector(':scope > span')!.textContent,
        ]);
        expect(rows).toEqual(expected[offer]);
        // Units are accented; digits and platform names are not.
        const units = Array.from(layer.querySelectorAll('.proof-unit'), (u) => u.textContent);
        expect(units.every((u) => /^[^\d]+$/.test(u ?? ''))).toBe(true);
        expect(root.querySelector('a')).toHaveAccessibleName('Offer Details');
    },
);
