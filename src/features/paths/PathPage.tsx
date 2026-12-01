import { Link, useParams } from 'react-router';
import { paths } from '@/lib/content';
import { pathCapstones, pathProgress, type CapstoneView } from '@/lib/paths';
import { useProgress } from '@/lib/progress/react';
import { ProgressBar, ProgressRing } from '@/components/ProgressBar';
import { Badge, LevelBadge, StatusBadge } from '@/components/Badge';
import { Icon } from '@/components/Icon';
import { TopicStatusIcon } from '@/components/TopicStatusIcon';
import { ButtonLink } from '@/components/ui/Button';
import { CardLink, staggerIndex } from '@/components/ui/Card';
import { IconTile } from '@/components/ui/IconTile';
import { SuccessIllustration } from '@/components/ui/illustrations';
import { Breadcrumbs } from '@/components/ui/PageHeader';
import { NotFound } from '@/app/NotFound';
import { NAV } from '@/app/navItems';
import { AREA_ICON, ChallengeLevelBadge, ChallengeProgressBadges, useChallengeProgress } from '@/features/challenges/shared';

export function PathPage() {
  const { pathId } = useParams();
  const progress = useProgress((d) => d.topics);
  const path = paths.find((p) => p.id === pathId);
  if (!path) return <NotFound />;
  const pp = pathProgress(path, progress);
  const capstones = pathCapstones(path);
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
          <ButtonLink
            to={`/topics/${pp.next.meta.id}`}
            size="lg"
            className="mt-6 max-sm:h-auto max-sm:min-h-12 max-sm:w-full max-sm:py-3 max-sm:text-center max-sm:whitespace-normal"
            leading={<Icon name="play" className="size-4 shrink-0" />}
          >
            {pp.learned === 0 ? 'Start' : 'Continue'} with {pp.next.meta.title}
          </ButtonLink>
        )}
      </header>

      {done && (
        <section className="mt-6 flex animate-page-in items-center gap-5 rounded-2xl bg-success-soft p-5 sm:p-6">
          <SuccessIllustration className="w-28 shrink-0 animate-pop max-sm:hidden" />
          <div>
            <h2 className="text-xl font-extrabold text-success-ink">Path complete</h2>
            <p className="mt-1 text-sm text-fg-soft">
              Every required step is learned. {capstones.length ? 'Put it into practice with a capstone challenge below, and keep' : 'Keep'} it fresh with Interview mode and
              Flashcards.
            </p>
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

      {capstones.length > 0 && <Capstones capstones={capstones} />}
    </div>
  );
}

/** The path's capstone challenges: a realistic brief to design against once the theory is in place. */
function Capstones({ capstones }: { capstones: CapstoneView[] }) {
  const { progress } = useChallengeProgress();
  return (
    <section aria-labelledby="capstones" className="mt-12">
      <div className="flex items-center gap-3">
        <IconTile name={NAV.challenges.icon} hue={NAV.challenges.hue} />
        <h2 id="capstones" className="text-xl font-bold text-fg">
          Capstone challenges
        </h2>
      </div>
      <p className="mt-3 max-w-[65ch] text-sm text-fg-soft">
        Put the path into practice: design against a realistic brief, timed like an interview or as a take-home, then compare with the reference solution and ask Claude to review
        it.
      </p>
      <ul aria-label="Capstone challenges" className="stagger mt-4 grid gap-4 md:grid-cols-2">
        {capstones.map(({ meta, note }, i) => (
          <li key={meta.id} style={staggerIndex(i)}>
            <CardLink to={`/challenges/${meta.id}`} className="group flex h-full flex-col p-5">
              <span className="flex items-start gap-3">
                <IconTile name={AREA_ICON[meta.area]} hue="warning" />
                <span className="min-w-0 flex-1 font-bold text-fg">{meta.title}</span>
              </span>
              <span className="mt-3 block flex-1 text-sm text-muted">{note ?? meta.summary}</span>
              <span className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-sm">
                <ChallengeLevelBadge level={meta.level} />
                <Badge icon={<Icon name="clock" className="size-3.5" />}>{meta.timedMinutes} min</Badge>
                <ChallengeProgressBadges progress={progress.get(meta.id)} />
                <Icon name="arrowRight" className="ml-auto size-4 text-accent-ink transition-transform duration-200 group-hover:translate-x-1" />
              </span>
            </CardLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
