import type { ReactNode } from 'react';

/** Friendly empty state: an illustration, a short title, what to do next, and (usually) one action. */
export function EmptyState({
  illustration,
  title,
  children,
  action,
  className = '',
  headingLevel = 2,
}: {
  illustration?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
  headingLevel?: 1 | 2 | 3;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div className={`flex animate-page-in flex-col items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center sm:py-12 ${className}`}>
      {illustration && <div className="w-44 max-w-full sm:w-52">{illustration}</div>}
      <Heading className="mt-4 text-xl font-bold text-fg">{title}</Heading>
      {children && <div className="mt-2 max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
