import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { IconName } from '../Icon';
import { IconTile } from './IconTile';
import type { Hue } from './hues';

export interface Crumb {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm">
      <ol className="flex flex-wrap items-center gap-1.5 text-muted">
        {items.map((c, i) => (
          <Fragment key={`${c.label}-${i}`}>
            {i > 0 && (
              <li aria-hidden="true" className="text-line">
                /
              </li>
            )}
            <li>
              {c.to ? (
                <Link to={c.to} className="rounded-md font-medium transition-colors hover:text-accent-ink hover:underline">
                  {c.label}
                </Link>
              ) : (
                <span aria-current="page" className="text-fg-soft">
                  {c.label}
                </span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}

/** Page title block: optional colour-coded icon, breadcrumbs, a bold title, an intro line and the page's actions. */
export function PageHeader({
  title,
  description,
  icon,
  hue = 'accent',
  crumbs,
  actions,
  className = '',
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: IconName;
  hue?: Hue;
  crumbs?: Crumb[];
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`mb-8 ${className}`}>
      {crumbs && <div className="mb-3">{<Breadcrumbs items={crumbs} />}</div>}
      <div className="flex flex-wrap items-start gap-4">
        {icon && <IconTile name={icon} hue={hue} size="lg" className="max-sm:hidden" />}
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">{title}</h1>
          {description && <p className="mt-2 max-w-[70ch] text-base text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
    </header>
  );
}
