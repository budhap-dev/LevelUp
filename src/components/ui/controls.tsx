import type { ReactNode, SelectHTMLAttributes } from 'react';
import { Icon } from '../Icon';

/** Text inputs and selects: 44 px tall, 10 px radius, accent edge and ring when focused. */
export const inputClass =
  'h-11 w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-fg shadow-xs transition-[border-color,box-shadow] duration-200 ease-(--ease-out-soft) ' +
  'placeholder:text-muted hover:border-muted focus-visible:border-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent-soft';

export const labelClass = 'mb-1.5 block text-xs font-semibold tracking-[0.06em] text-muted uppercase';

/** A native <select> (keyboard and screen-reader behaviour for free) styled to match the inputs. */
export function Select({ label, className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  return (
    <label className={`flex flex-col ${className}`}>
      <span className={labelClass}>{label}</span>
      <span className="relative">
        <select className={`${inputClass} cursor-pointer appearance-none pr-10`} {...rest}>
          {children}
        </select>
        <Icon name="chevronDown" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" />
      </span>
    </label>
  );
}

/** On/off switch: a checkbox with role="switch". The knob slides; the track fills with the accent. */
export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-fg-soft">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="relative h-7 w-12 shrink-0 rounded-full border border-line bg-subtle transition-colors duration-200 peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent after:absolute after:top-0.5 after:left-0.5 after:size-5.5 after:rounded-full after:bg-surface after:shadow-sm after:transition-transform after:duration-200 after:ease-(--ease-out-soft) peer-checked:after:translate-x-5"
      />
      {children}
    </label>
  );
}

/**
 * Segmented control built from radio inputs (pass <label><input type="radio" className="sr-only"/>…</label> children
 * with `segmentClass`). The checked segment fills with the accent; focus shows a ring on the segment.
 */
export const segmentGroupClass = 'inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface p-1 shadow-xs';
export const segmentClass =
  'flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium text-fg-soft transition-[background-color,color,transform] duration-200 ease-(--ease-out-soft) ' +
  'hover:bg-subtle hover:text-fg active:scale-[0.97] has-checked:bg-accent has-checked:font-semibold has-checked:text-on-accent has-checked:shadow-sm ' +
  'has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent';
