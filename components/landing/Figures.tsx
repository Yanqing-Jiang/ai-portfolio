import type { OfferFigure } from './offerFigures';

export type FiguresProps = { figures: OfferFigure[] };

export function Figure({ figure, value = figure.value }: { figure: OfferFigure; value?: number }) {
    return (
        <div className="proof-figure">
            <strong>
                {figure.prefix && <span className="proof-unit">{figure.prefix}</span>}
                <span className="proof-digits">{value.toLocaleString('en-US')}</span>
                {figure.suffix && <span className="proof-unit">{figure.suffix}</span>}
            </strong>
            <div>{figure.label}{figure.detail && <small>{figure.detail}</small>}</div>
        </div>
    );
}
