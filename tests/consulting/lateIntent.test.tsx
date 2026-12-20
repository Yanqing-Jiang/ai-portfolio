/**
 * The consult page reads ?path= in a layout effect, after IntakeChat's first
 * render, so the landing intent arrives one render late. The chat must adopt it
 * (landing "Enterprise workflow" → enterprise Q1), not stay on the generic fork.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { IntakeChat } from '@/components/consulting/IntakeChat';

vi.mock('@/services/config', () => ({
    configService: { getBackendUrl: () => 'http://backend.test' },
}));

const noop = () => {};
// jsdom has no Element.scrollTo; the chat auto-scrolls on every message.
Element.prototype.scrollTo = function () {} as typeof Element.prototype.scrollTo;

describe('IntakeChat landing intent', () => {
    it('switches from the fork to enterprise Q1 when the path arrives after mount', async () => {
        const { rerender } = render(<IntakeChat path={null} onComplete={noop} onFallback={noop} />);
        expect(screen.getByText(/What are you trying to improve\?/)).toBeTruthy();

        rerender(<IntakeChat path="business" onComplete={noop} onFallback={noop} />);
        expect(await screen.findByText(/What do you want first\?/)).toBeTruthy();
        expect(screen.queryByText(/What are you trying to improve\?/)).toBeNull();
        expect(screen.getByText('Every team sees the same numbers')).toBeTruthy();
        expect(screen.getByText('Understand why margins are falling')).toBeTruthy();
        expect(screen.queryByText('Your project brief')).toBeNull();
    });
});
