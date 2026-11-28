import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';

const SURFACE = 'rounded-2xl border border-line bg-surface shadow-sm';
/** Interactive cards lift on hover and get an accent edge; pressing squashes them slightly. */
const INTERACTIVE =
  'block transition-[transform,box-shadow,border-color] duration-200 ease-(--ease-out-soft) hover:-translate-y-1 hover:border-accent hover:shadow-md active:scale-[0.99] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent';

export const cardClass = (interactive = false, className = '') => `${SURFACE} ${interactive ? INTERACTIVE : ''} ${className}`;

export function Card({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cardClass(false, className)} {...rest}>
      {children}
    </div>
  );
}

export function CardLink({ className = '', children, ...rest }: LinkProps) {
  return (
    <Link className={cardClass(true, className)} {...rest}>
      {children}
    </Link>
  );
}

/** Index for `.stagger` children: `<li style={staggerIndex(i)}>`. */
export const staggerIndex = (i: number) => ({ '--i': i }) as CSSProperties;

/** Small uppercase label above a card's main value. */
export function Eyebrow({ children, color = 'text-muted', className = '' }: { children: ReactNode; color?: string; className?: string }) {
  return <p className={`text-xs font-semibold tracking-[0.06em] uppercase ${color} ${className}`}>{children}</p>;
}
