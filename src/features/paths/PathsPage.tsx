import { paths } from '@/lib/content';
import { pathProgress } from '@/lib/paths';
import { useProgress } from '@/lib/progress/react';
import { ProgressRing } from '@/components/ProgressBar';
import { Icon } from '@/components/Icon';
import { Badge } from '@/components/Badge';
import { CardLink, staggerIndex } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { NAV } from '@/app/navItems';

export function PathsPage() {
  const progress = useProgress((d) => d.topics);
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Learning paths"
        icon={NAV.paths.icon}
        hue={NAV.paths.hue}
        description="Ordered routes through the topics for a specific career move. Mark topics Learned to move along a path."
      />
      <ul className="stagger grid gap-4 md:grid-cols-2">
        {paths.map((p, i) => {
          const pp = pathProgress(p, progress);
          const pct = pp.required ? Math.round((pp.learned / pp.required) * 100) : 0;
          const done = !pp.next;
          return (
            <li key={p.id} style={staggerIndex(i)}>
              <CardLink to={`/paths/${p.id}`} className="group flex h-full flex-col p-5 sm:p-6">
                <span className="flex items-start gap-4">
                  <span className="min-w-0 flex-1">
                    <h2 className="text-xl font-bold text-fg">{p.title}</h2>
                    <span className="mt-2 block text-sm text-muted">{p.description}</span>
                  </span>
                  <ProgressRing value={pp.learned} max={pp.required} label={`${p.title}: steps learned`} hue={done ? 'success' : 'insight'} size={72}>
                    <span className="text-sm font-bold text-fg tabular-nums">{pct}%</span>
                  </ProgressRing>
                </span>
                <span className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-sm">
                  {done ? (
                    <Badge tone="success" icon={<Icon name="trophy" className="size-3.5" />}>
                      Path complete
                    </Badge>
                  ) : (
                    <>
                      <span className="text-muted">Next:</span>
                      <span className="font-semibold text-fg">{pp.next!.meta.title}</span>
                    </>
                  )}
                  <span className="ml-auto inline-flex items-center gap-1 font-semibold text-accent-ink">
                    {pp.learned}/{pp.required} steps
                    <Icon name="arrowRight" className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </span>
                </span>
              </CardLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
