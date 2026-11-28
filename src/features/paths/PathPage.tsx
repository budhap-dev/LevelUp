import { Link, useParams } from 'react-router';
import { paths } from '@/lib/content';
import { pathProgress } from '@/lib/paths';
import { useProgress } from '@/lib/progress/react';
import { ProgressBar, ProgressRing } from '@/components/ProgressBar';
import { Badge, LevelBadge, StatusBadge } from '@/components/Badge';
import { Icon } from '@/components/Icon';
import { TopicStatusIcon } from '@/components/TopicStatusIcon';
import { ButtonLink } from '@/components/ui/Button';
import { staggerIndex } from '@/components/ui/Card';
import { SuccessIllustration } from '@/components/ui/illustrations';
import { Breadcrumbs } from '@/components/ui/PageHeader';
import { NotFound } from '@/app/NotFound';

export function PathPage() {
  const { pathId } = useParams();
  const progress = useProgress((d) => d.topics);
  const path = paths.find((p) => p.id === pathId);
  if (!path) return <NotFound />;
  const pp = pathProgress(path, progress);
  const done = !pp.next;
  const pct = pp.required ? Math.round((pp.learned / pp.required) * 100) : 0;

  return (
    <div className="mx-auto max-w-3xl">
      <Breadcrumbs items={[{ label: 'Learning paths', to: '/paths' }, { label: path.title }]} />

      <header className="mt-4 rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start gap-6">
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">{path.title}</h1>
            <p className="mt-3 max-w-[60ch] text-fg-soft">{path.description}</p>
          </div>
          <ProgressRing value={pp.learned} max={pp.required} label="Path steps learned" hue={done ? 'success' : 'insight'} size={96} stroke={9}>
            <span className="text-center">
              <span className="block font-display text-xl font-extrabold text-fg tabular-nums">{pct}%</span>
              <span className="block text-[0.6875rem] font-semibold text-muted">learned</span>
            </span>
          </ProgressRing>
        </div>
        <div className="mt-6">
          <ProgressBar value={pp.learned} max={pp.required} label="Path progress" hue={done ? 'success' : 'insight'} size="md" />
          <p className="mt-2 text-sm text-muted">
            {pp.learned} of {pp.required} steps learned{pp.steps.length > pp.required ? ` · ${pp.steps.length - pp.required} optional` : ''}
          </p>
        </div>
        {pp.next && (
          <ButtonLink to={`/topics/${pp.next.meta.id}`} size="lg" className="mt-6 max-sm:w-full" leading={<Icon name="play" className="size-4" />}>
            {pp.learned === 0 ? 'Start' : 'Continue'} with {pp.next.meta.title}
          </ButtonLink>
        )}
      </header>

      {done && (
        <section className="mt-6 flex animate-page-in items-center gap-5 rounded-2xl bg-success-soft p-5 sm:p-6">
          <SuccessIllustration className="w-28 shrink-0 animate-pop max-sm:hidden" />
          <div>
            <h2 className="text-xl font-extrabold text-success-ink">Path complete</h2>
            <p className="mt-1 text-sm text-fg-soft">Every required step is learned. Keep it fresh with Interview mode and Flashcards.</p>
          </div>
        </section>
      )}

      <ol aria-label="Steps" className="stagger relative mt-8 space-y-3 before:absolute before:top-4 before:bottom-4 before:left-[1.65rem] before:w-0.5 before:bg-line">
        {pp.steps.map((s, i) => {
          const isNext = s === pp.next;
          return (
            <li key={s.meta.id} style={staggerIndex(i)} className="relative">
              <Link
                to={`/topics/${s.meta.id}`}
                aria-current={isNext ? 'step' : undefined}
                className={`flex gap-4 rounded-2xl border p-4 transition-[transform,box-shadow,border-color] duration-200 ease-(--ease-out-soft) hover:-translate-y-0.5 hover:border-accent hover:shadow-md ${
                  isNext ? 'border-accent bg-accent-soft shadow-sm' : 'border-line bg-surface'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`relative flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums ring-4 ring-canvas ${
                    s.learned ? 'bg-success text-surface' : isNext ? 'bg-accent text-on-accent' : 'border-2 border-line bg-surface text-fg-soft'
                  }`}
                >
                  {s.learned ? <Icon name="check" className="size-4" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                    {s.meta.title}
                    <TopicStatusIcon state={progress[s.meta.id]?.state} />
                    {isNext && <Badge tone="soft">Up next</Badge>}
                    {s.optional && <span className="text-xs font-medium text-muted">Optional</span>}
                  </span>
                  {s.note && <span className="mt-1 block text-sm text-fg-soft">{s.note}</span>}
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    <LevelBadge level={s.meta.level} />
                    <StatusBadge status={s.meta.status} />
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
