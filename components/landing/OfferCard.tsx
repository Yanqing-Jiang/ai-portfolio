import { useEffect, useState } from 'react';
import { offerFigures, type Offer } from './offerFigures';
import { Link, useLocation } from 'react-router-dom';
import { prefetchRoute } from '../../lib/routePrefetch';
import { usePrefersReducedMotion } from '../../lib/usePrefersReducedMotion';
import ProofSwap from './ProofSwap';
import ProofPanel from './ProofPanel';
import ProofLedger from './ProofLedger';
import './proof.css';

const desktop = '(min-width: 768px) and (hover: hover) and (pointer: fine)';

type Props = { offer: Offer; to: string; title: string; description: string };

export default function OfferCard({ offer, to, title, description }: Props) {
    // DEBT: preview-only variant switch — delete the unchosen variants and this param once Yanqing picks one.
    const query = new URLSearchParams(useLocation().search).get('proof');
    const variant = query === 'b' || query === 'c' ? query : 'a';
    const figures = offerFigures[offer];
    const [enabled, setEnabled] = useState(false);
    const [hover, setHover] = useState(false);
    const [focus, setFocus] = useState(false);
    const reduced = usePrefersReducedMotion();
    useEffect(() => {
        if (!window.matchMedia) return;
        const media = window.matchMedia(desktop);
        const sync = () => setEnabled(media.matches);
        sync();
        media.addEventListener('change', sync);
        return () => media.removeEventListener('change', sync);
    }, []);

    const active = enabled && (hover || focus);
    return (
        <Link
            to={to}
            onMouseEnter={() => prefetchRoute(to)}
            onPointerEnter={event => setHover(event.pointerType !== 'touch')}
            onPointerLeave={() => setHover(false)}
            onPointerCancel={() => setHover(false)}
            onFocus={event => {
                prefetchRoute(to);
                setFocus(event.currentTarget.matches(':focus-visible'));
            }}
            onBlur={() => setFocus(false)}
            data-offer={offer}
            data-proof={variant}
            data-active={active}
            className="offer-card group relative grid grid-rows-[auto_1fr] rounded-[6px] border border-[#37332E] bg-[#191816]/75 p-5 backdrop-blur-[3px] transition-all duration-200 motion-safe:hover:-translate-y-0.5 hover:border-[#F04A32]/60 hover:bg-[#191816]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F04A32]"
        >
            <div className="proof-title flex items-start justify-between gap-2">
                <h2 className="text-[17px] font-bold leading-snug text-[#F1EADF]">{title}</h2>
                <span className="text-[15px] font-semibold text-[#A8A096] transition-transform duration-200 motion-safe:group-hover:translate-x-1 group-hover:text-[#F04A32]" aria-hidden="true">→</span>
            </div>
            <p className="proof-description mt-2 text-[14px] leading-[1.5] text-[#A8A096]">{description}</p>
            <div aria-hidden="true" className="proof-layer">
                {variant === 'b' ? <ProofPanel figures={figures} /> : variant === 'c' ? <ProofLedger figures={figures} /> :
                    <ProofSwap figures={figures} count={active && !reduced} />}
            </div>
        </Link>
    );
}
