import { Figure, type FiguresProps } from './Figures';

export default function ProofLedger({ figures }: FiguresProps) {
    return (
        <div className="proof-ledger">
            {figures.map((figure, index) => (
                <div key={index}><Figure figure={figure} /></div>
            ))}
        </div>
    );
}
