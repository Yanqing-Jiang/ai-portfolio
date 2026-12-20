import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import BusinessShowcase from '@/components/landing/BusinessShowcase';

it('links the business context panel to Supreme Metric and its margin example', () => {
    const root = document.createElement('div');
    root.innerHTML = renderToString(<MemoryRouter><BusinessShowcase /></MemoryRouter>);
    expect(root.querySelectorAll('details')).toHaveLength(4);
    expect(root.querySelector('details[open]')).toBeNull();
    expect(root.querySelector('details:first-of-type summary')).toHaveTextContent('I have AI. Why am I still explaining my business to it?');
    expect(root.querySelector('details:first-of-type a')).toHaveTextContent('Explore Supreme Metric');
    expect(root.querySelector('details:first-of-type a')).toHaveAttribute('href', '/supreme-metric');
    const doc = new DOMParser().parseFromString(
        readFileSync('public/embed/supreme-metric/index.html', 'utf8'), 'text/html',
    );
    expect(Array.from(doc.querySelectorAll('.hero-links a'), link =>
        [link.textContent, link.getAttribute('href')])).toEqual([
        ['How it works', '#question'], ['Margin review Example', '#margin'],
    ]);
    expect(doc.querySelector('.hero h1')?.textContent).toBe('The standard before AI answer.');
    const review = doc.querySelector('#margin')!;
    expect(review.textContent).not.toContain('Synthetic data');
    expect(review.querySelector('h2')?.textContent).toMatch(/Sales ↑ .*Profit ↓ .*Why/);
    expect(review.querySelector('[aria-label="Media funnel"]')?.textContent?.match(/funnel budget/g)).toHaveLength(3);
    expect(doc.querySelector('#answer')).toBeNull();
    const path = Array.from(review.querySelectorAll('.branch .hit'), el => el.firstChild?.textContent);
    expect(path).toEqual(['Brand X Profit %', 'Paid media', 'Lower funnel budget', 'Generic']);
    expect(review.querySelectorAll('button')).toHaveLength(1);
    expect(review.querySelectorAll('.pulse')).toHaveLength(4);
    const changes = Array.from(review.querySelectorAll('.hit b'), el => el.textContent);
    // Spend in thousands. Generic is the only change across all three levels.
    for (const [i, prior] of [90, 25, 10].entries()) {
        expect(changes[i + 1]).toContain('+' + Number((30 / prior * 100).toFixed(1)) + '%');
    }
    expect(review.querySelector('[aria-label="Cost change"] .node:first-child')?.textContent).toContain('Paid media');
    expect(review.querySelector('.two .node b')?.textContent).toBe('$15K');
    expect(changes[0]).toBe('22% → 15%');
    // Other brands earn 22% on $100K of additional sales. Brand X loses $30K.
    expect(review.querySelector('h2')?.textContent).toContain('Profit ↓ $' + (30 - 100 * .22) + 'K');
    const campaigns = review.querySelectorAll('.two small');
    [640, 5].forEach((count, i) => {
        const label = campaigns[i].textContent!;
        expect(label).toContain(count + ' new');
        expect(count).toBeLessThanOrEqual(10000 * parseFloat(label) / 100);
    });
    expect(review.querySelector('.verdict + .action-owner strong')?.textContent).toBe('Campaign Manager');
    expect(review.querySelector('.two .hit + .verdict')?.textContent).toBe('Who to contact?');
});
