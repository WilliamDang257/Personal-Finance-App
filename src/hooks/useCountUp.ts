import { useEffect, useRef, useState } from 'react';

export function useCountUp(target: number, duration = 700) {
    const [value, setValue] = useState(0);
    const frameRef = useRef<number | undefined>(undefined);
    const startRef = useRef<number | null>(null);
    const fromRef = useRef(0);
    const displayRef = useRef(0);

    useEffect(() => {
        fromRef.current = displayRef.current;
        startRef.current = null;
        if (frameRef.current) cancelAnimationFrame(frameRef.current);

        const animate = (ts: number) => {
            if (!startRef.current) startRef.current = ts;
            const elapsed = ts - startRef.current;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            const next = fromRef.current + (target - fromRef.current) * eased;
            displayRef.current = next;
            setValue(next);
            if (progress < 1) {
                frameRef.current = requestAnimationFrame(animate);
            }
        };

        frameRef.current = requestAnimationFrame(animate);
        return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current); };
    }, [target, duration]);

    return value;
}
