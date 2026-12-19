import { useEffect, useState } from 'react';
import { Figure, type FiguresProps } from './Figures';

export default function ProofSwap({ figures, count }: FiguresProps & { count: boolean }) {
    const [elapsed, setElapsed] = useState(0);
    useEffect(() => {
        if (!count) {
            setElapsed(0);
            return;
        }
        const start = performance.now();
        let frame: number;
        const tick = (time: number) => {
            const ms = time - start;
            setElapsed(ms);
            if (ms < 960) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [count]);

    return (
        <>
            <div className="proof-rule" />
            <div className="proof-swap">
                {figures.map((figure, index) => {
                    const { value } = figure;
                    const progress = Math.min(1, Math.max(0, (elapsed - 140 - index * 100) / 620));
                    const current = Math.round(value * (1 - (1 - progress) ** 3));
                    return <Figure key={index} figure={figure} value={count ? current : value} />;
                })}
            </div>
        </>
    );
}
