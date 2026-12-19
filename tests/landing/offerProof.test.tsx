import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import OfferCard from '@/components/landing/OfferCard';

const values = {
    enterprise: ['4,000+', '$150M', '3'],
    personal: ['4,600', '4,100', '25'],
    training: ['6', '4'],
};

it.each(['a', 'b', 'c'])('prerenders final figures outside the accessible link name for %s', variant => {
    for (const offer of ['enterprise', 'personal', 'training'] as const) {
        const root = document.createElement('div');
        root.innerHTML = renderToString(
            <MemoryRouter initialEntries={['/?proof=' + variant]}>
                <OfferCard offer={offer} to="/consult" title="Offer" description="Details" />
            </MemoryRouter>,
        );
        const proof = root.querySelector(`[data-proof="${variant}"] .proof-layer[aria-hidden="true"]`)!;
        expect(Array.from(proof.querySelectorAll('strong'), el => el.textContent)).toEqual(values[offer]);
        expect(proof.querySelector('.proof-digits')?.textContent).toBe(values[offer][0].replace('+', ''));
        expect(proof.querySelector('small')?.textContent).toBe(offer === 'enterprise' ? 'Azure, GCP, AWS' : undefined);
        expect(root.querySelector('a')).toHaveAccessibleName('Offer Details');
    }
});
