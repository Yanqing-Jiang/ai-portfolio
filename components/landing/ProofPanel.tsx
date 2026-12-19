import { Figure, type FiguresProps } from './Figures';

export default function ProofPanel({ figures }: FiguresProps) {
    return (
        <div className="proof-panel">
            {figures.map((figure, index) => <Figure key={index} figure={figure} />)}
        </div>
    );
}
