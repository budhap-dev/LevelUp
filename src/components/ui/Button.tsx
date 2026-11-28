import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'special';
export type ButtonSize = 'sm' | 'md' | 'lg';

const BASE =
  'relative inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap select-none ' +
  'transition-[transform,box-shadow,background-color,border-color,color] duration-200 ease-(--ease-out-soft) ' +
  'focus-visible:outline-3 focus-visible:outline-offset-2 ' +
  'enabled:active:scale-[0.97] [&:not(button)]:active:scale-[0.97] ' +
  'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50';

/** Hover lifts and deepens; pressed squashes slightly (in BASE). The focus ring takes the button's own colour. */
const LIFT = 'hover:-translate-y-0.5 hover:shadow-md disabled:hover:translate-y-0 disabled:hover:shadow-none';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: `bg-accent text-on-accent shadow-sm outline-accent hover:bg-accent-strong ${LIFT}`,
  // Tinted: a solid darker tint would cost the ink its contrast in dark themes, so hover adds an accent edge instead.
  secondary: `bg-accent-soft text-accent-ink outline-accent ring-1 ring-transparent ring-inset hover:ring-accent ${LIFT}`,
  outline: `border border-line bg-surface text-fg outline-accent hover:border-accent hover:text-accent-ink ${LIFT}`,
  ghost: 'text-fg-soft outline-accent hover:bg-subtle hover:text-fg',
  destructive: `bg-danger text-on-danger shadow-sm outline-danger hover:bg-danger-strong ${LIFT}`,
  /** A saved or "on" state for bookmarks and achievements: purple tint (special). */
  special: `border border-special bg-special-soft text-special-ink outline-special ${LIFT}`,
};

/** Visual heights 36/44/48 px. `sm` keeps a 44 px touch target with an invisible hit area. */
const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm before:absolute before:-inset-1 before:content-[""]',
  md: 'h-11 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
};
const ICON_SIZES: Record<ButtonSize, string> = {
  sm: 'size-9 before:absolute before:-inset-1 before:content-[""]',
  md: 'size-11',
  lg: 'size-12',
};

export interface ButtonStyle {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Square button for a single icon; give it an aria-label. */
  icon?: boolean;
  className?: string;
}

/** Class names for anything that should look like a button: <button>, <Link>, <a>, or a file-input <label>. */
export function buttonClass({ variant = 'primary', size = 'md', icon = false, className = '' }: ButtonStyle = {}) {
  return `${BASE} ${VARIANTS[variant]} ${icon ? ICON_SIZES[size] : SIZES[size]} ${className}`;
}

export function Spinner({ className = 'size-4' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`animate-spin ${className}`} fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonStyle {
  /** Shows a spinner, disables the button and sets aria-busy. The label stays, so the width doesn't jump. */
  loading?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, icon, className, loading = false, leading, trailing, disabled, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonClass({ variant, size, icon, className })} {...rest}>
      {loading ? <Spinner /> : leading}
      {children}
      {trailing}
    </button>
  );
});

export function ButtonLink({ variant, size, icon, className, leading, trailing, children, ...rest }: LinkProps & ButtonStyle & { leading?: ReactNode; trailing?: ReactNode }) {
  return (
    <Link className={buttonClass({ variant, size, icon, className })} {...rest}>
      {leading}
      {children}
      {trailing}
    </Link>
  );
}
