import { useEffect, useState } from 'react';
import { HUE, type Hue } from './ui/hues';

/** Grows in from zero on mount. Animated with transform (scaleX), not width. Teal (insight) by default: progress is a stat. */
export function ProgressBar({ value, max, label, hue = 'insight', size = 'sm' }: { value: number; max: number; label: string; hue?: Hue; size?: 'sm' | 'md' }) {
  const ratio = max ? Math.min(1, value / max) : 0;
  const shown = useMounted();
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={`overflow-hidden rounded-full bg-subtle ${size === 'md' ? 'h-2.5' : 'h-1.5'}`}
    >
      <div
        className={`h-full origin-left rounded-full transition-transform duration-700 ease-(--ease-out-soft) ${HUE[hue].fill}`}
        style={{ transform: `scaleX(${shown ? ratio : 0})` }}
      />
    </div>
  );
}

/** Circular progress. The arc draws in on mount; the label in the middle is up to the caller. */
export function ProgressRing({
  value,
  max,
  label,
  hue = 'insight',
  size = 64,
  stroke = 7,
  children,
}: {
  value: number;
  max: number;
  label: string;
  hue?: Hue;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}) {
  const shown = useMounted();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = max ? Math.min(1, value / max) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg aria-hidden="true" width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-subtle" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - (shown ? ratio : 0))}
          className={`${HUE[hue].stroke} transition-[stroke-dashoffset] duration-1000 ease-(--ease-out-soft)`}
          style={{ opacity: ratio > 0 ? 1 : 0 }}
        />
      </svg>
      {children && <span className="absolute inset-0 flex items-center justify-center">{children}</span>}
    </div>
  );
}

/** False on the first paint, true on the next: lets a transition run from the empty state. */
function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return mounted;
}
