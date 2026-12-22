import { useEffect, useRef, useState } from 'react';

export interface StatDelta {
  value: string;
  direction: 'up' | 'down';
  /** Whether the change is good or bad for the business. */
  tone: 'good' | 'bad' | 'neutral';
}

/** Count-up for plain numbers; skips animation under prefers-reduced-motion. */
export function CountUp({ value, duration = 700 }: { value: number; duration?: number }) {
  // No matchMedia (e.g. jsdom) or reduced motion: render the final value with no animation.
  const [animate] = useState(
    () =>
      typeof window.matchMedia === 'function' &&
      typeof requestAnimationFrame === 'function' &&
      import.meta.env.MODE !== 'test' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [n, setN] = useState(animate ? 0 : value);
  const prev = useRef(0);
  useEffect(() => {
    if (!animate) return;
    const from = prev.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      setN(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
      else prev.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, animate]);
  return <>{animate ? n : value}</>;
}
