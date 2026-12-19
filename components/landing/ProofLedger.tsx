import type { OfferFigure } from './offerFigures';

// '800+' → digits cream, '+' vermilion (echoes the hero period); '$150M' → '$'
// and 'M' vermilion. Non-numeric values ('Azure Databricks') render plain.
const NUMERIC = /^(\$?)([\d.,]+)(\D*)$/;

function Value({ value }: { value: string }) {
    const m = value.match(NUMERIC);
    if (!m) return <strong>{value}</strong>;
    const [, prefix, digits, suffix] = m;
    return (
        <strong>
            {prefix && <span className="proof-unit">{prefix}</span>}
            {digits}
            {suffix && <span className="proof-unit">{suffix}</span>}
        </strong>
    );
}

export default function ProofLedger({ figures }: { figures: OfferFigure[] }) {
    return (
        <div className="proof-ledger">
            {figures.map((figure) => (
                <div key={figure.value}>
                    <div className="proof-figure">
                        <Value value={figure.value} />
                        <span>{figure.label}</span>
                    </div>
                </div>
            ))}
        </div>
    );
}
