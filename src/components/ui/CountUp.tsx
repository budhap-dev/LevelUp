import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 800;
const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * A number that counts up to `value` when it first appears (and from the old value when it changes).
 * Screen readers get the final value straight away; the moving digits are hidden from them.
 */
export function CountUp({ value, className = '' }: { value: number; className?: string }) {
  const [shown, setShown] = useState(() => (reducedMotion() || value === 0 ? value : 0));
  const current = useRef(shown);

  useEffect(() => {
    const set = (n: number) => {
      current.current = n;
      setShown(n);
    };
    if (reducedMotion() || typeof requestAnimationFrame !== 'function') return set(value);
    const from = current.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS);
      set(Math.round(from + (value - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <span className={`tabular-nums ${className}`}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">{shown}</span>
    </span>
  );
}
