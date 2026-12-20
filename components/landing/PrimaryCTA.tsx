import type React from 'react';
import { Link } from 'react-router-dom';
import { prefetchRoute } from '../../lib/routePrefetch';

const PrimaryCTA: React.FC<{ to: string; children: React.ReactNode; onClick?: () => void; className?: string }> = ({
    to,
    children,
    onClick,
    className = '',
}) => (
    <Link
        to={to}
        onClick={onClick}
        onMouseEnter={() => prefetchRoute(to)}
        onFocus={() => prefetchRoute(to)}
        className={`group inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] bg-[#F04A32] px-6 py-3 text-[15px] font-semibold text-[#12110F] transition-colors duration-200 hover:bg-[#D63B27] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F04A32] ${className}`}
    >
        <span>{children}</span>
        <span className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true">→</span>
    </Link>
);

export default PrimaryCTA;
