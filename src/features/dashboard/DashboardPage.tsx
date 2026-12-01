import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { getTopicMeta, groups, paths, topics, topicsInGroup } from '@/lib/content';
import { pathProgress } from '@/lib/paths';
import { ProgressBar, ProgressRing } from '@/components/ProgressBar';
import { Icon, type IconName } from '@/components/Icon';
import { groupIcon } from '@/components/groupIcons';
import { ButtonLink } from '@/components/ui/Button';
import { CardLink, Eyebrow, staggerIndex } from '@/components/ui/Card';
import { CountUp } from '@/components/ui/CountUp';
import { IconTile } from '@/components/ui/IconTile';
import { HeroIllustration } from '@/components/ui/illustrations';
import { HUE, type Hue } from '@/components/ui/hues';
import { PageHeader } from '@/components/ui/PageHeader';
import { SECTIONS } from '@/lib/content/constants';
import { useProgress } from '@/lib/progress/react';
import { useDueCounts } from '@/lib/srs/useDueCounts';
import { DashboardChallenges } from '@/features/challenges/DashboardChallenges';

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

/** A colour-coded stat that links to where you act on it. The number counts up; the label says what it is. */
function StatTile({ to, icon, hue, value, label, footer }: { to: string; icon: IconName; hue: Hue; value: number; label: string; footer?: ReactNode }) {
  return (
    <CardLink to={to} className="flex h-full flex-col p-4 sm:p-5">
      <IconTile name={icon} hue={hue} />
      <span className="mt-4 block">
        <CountUp value={value} className="block font-display text-3xl font-extrabold text-fg" /> <span className={`text-sm font-semibold ${HUE[hue].ink}`}>{label}</span>
      </span>
      {footer && <span className="mt-auto block pt-3">{footer}</span>}
    </CardLink>
  );
}

export function DashboardPage() {
  const progress = useProgress((d) => d.topics);
  const bookmarks = useProgress((d) => Object.keys(d.bookmarks).length);
  const withContent = topics.filter((t) => t.status !== 'stub');
  const learned = withContent.filter((t) => progress[t.id]?.state === 'learned').length;
  const questions = topics.reduce((n, t) => n + t.questionCount, 0);
  const due = useDueCounts();

  /** Most recently read topic that isn't finished. */
  const resume = useMemo(() => {
    const [latest] = Object.entries(progress)
      .filter(([id, p]) => p.lastVisitedAt && p.state !== 'learned' && getTopicMeta(id))
      .sort(([, a], [, b]) => b.lastVisitedAt!.localeCompare(a.lastVisitedAt!));
    if (!latest) return null;
    const [id, p] = latest;
    return { meta: getTopicMeta(id)!, section: SECTIONS.find((s) => s.id === p.lastSectionId), at: p.lastVisitedAt! };
  }, [progress]);

  const revision = useMemo(
    () => topics.filter((t) => progress[t.id]?.state === 'needs-revision').sort((a, b) => progress[a.id]!.updatedAt.localeCompare(progress[b.id]!.updatedAt)),
    [progress],
  );

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Dashboard"
        description={`${topics.length} topics across ${groups.length} groups · ${withContent.length} with content · ${questions} interview questions`}
        className="mb-6"
      />

      {/* Hero: the one primary action on this screen. Solid shapes only, no gradients. */}
      <section aria-labelledby="hero-h" className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        <span aria-hidden="true" className="absolute -top-16 -right-10 size-56 rounded-full bg-accent-soft max-md:hidden" />
        <span aria-hidden="true" className="absolute -bottom-12 left-1/2 size-28 rounded-full bg-warning-soft max-md:hidden" />
        <div className="relative grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_15rem]">
          <div>
            <Eyebrow color="text-accent-ink">{resume ? `${greeting()} · welcome back` : greeting()}</Eyebrow>
            {resume ? (
              <>
                <h2 id="hero-h" className="mt-2 text-2xl font-extrabold text-fg sm:text-3xl">
                  {resume.meta.title}
                </h2>
                <p className="mt-2 text-fg-soft">
                  {resume.section ? `${resume.section.heading} · ` : ''}last read {new Date(resume.at).toLocaleDateString()}
                </p>
                <ButtonLink
                  to={`/topics/${resume.meta.id}${resume.section ? `#${resume.section.id}` : ''}`}
                  size="lg"
                  className="group mt-6"
                  trailing={<Icon name="arrowRight" className="size-5 transition-transform duration-200 group-hover:translate-x-1" />}
                >
                  Continue where you left off<span className="sr-only">: {resume.meta.title}</span>
                </ButtonLink>
              </>
            ) : (
              <>
                <h2 id="hero-h" className="mt-2 text-2xl font-extrabold text-fg sm:text-3xl">
                  Pick a topic and start reading
                </h2>
                <p className="mt-2 max-w-[60ch] text-fg-soft">Your place is remembered, so you can always continue from here.</p>
                <ButtonLink
                  to="/topics?content=1"
                  size="lg"
                  className="group mt-6"
                  trailing={<Icon name="arrowRight" className="size-5 transition-transform duration-200 group-hover:translate-x-1" />}
                >
                  Browse topics with content
                </ButtonLink>
              </>
            )}
          </div>
          <HeroIllustration className="w-full max-md:hidden" />
        </div>
      </section>

      <ul aria-label="Your progress" className="stagger mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <li style={staggerIndex(0)}>
          <StatTile
            to="/topics?status=learned"
            icon="check"
            hue="success"
            value={learned}
            label={`of ${withContent.length} learned`}
            footer={<ProgressBar value={learned} max={withContent.length} label="Topics learned" hue="success" />}
          />
        </li>
        <li style={staggerIndex(1)}>
          <StatTile to="/interview" icon="chat" hue="warning" value={due.questions} label="questions due" />
        </li>
        <li style={staggerIndex(2)}>
          <StatTile to="/flashcards" icon="layers" hue="warning" value={due.flashcards} label="flashcards due" />
        </li>
        <li style={staggerIndex(3)}>
          <StatTile to="/bookmarks" icon="bookmark" hue="special" value={bookmarks} label={bookmarks === 1 ? 'bookmark' : 'bookmarks'} />
        </li>
      </ul>

      <DashboardChallenges />

      {revision.length > 0 && (
        <section aria-labelledby="revision-h" className="mt-6 rounded-2xl border border-line bg-warning-soft p-5">
          <h2 id="revision-h" className="flex items-center gap-2 text-sm font-bold text-warning-ink">
            <Icon name="refresh" className="size-4" />
            Needs revision
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {revision.map((t) => (
              <li key={t.id}>
                <Link
                  to={`/topics/${t.id}`}
                  className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface px-3.5 text-sm font-medium text-fg-soft transition-[border-color,color,transform] duration-200 hover:-translate-y-0.5 hover:border-warning hover:text-warning-ink"
                >
                  {t.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <h2 className="mt-12 text-xl font-bold text-fg">Learning paths</h2>
      <ul className="stagger mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {paths.map((p, i) => {
          const pp = pathProgress(p, progress);
          const pct = pp.required ? Math.round((pp.learned / pp.required) * 100) : 0;
          return (
            <li key={p.id} style={staggerIndex(i)}>
              <CardLink to={`/paths/${p.id}`} className="group flex h-full items-center gap-4 p-5">
                <ProgressRing value={pp.learned} max={pp.required} label={`${p.title}: steps learned`} hue={pp.next ? 'insight' : 'success'}>
                  <span className="text-sm font-bold text-fg tabular-nums">{pct}%</span>
                </ProgressRing>
                <span className="min-w-0 flex-1">
                  <span className="block font-display font-bold text-fg">{p.title}</span>
                  <span className="mt-1 block text-sm text-muted">
                    {pp.learned}/{pp.required} steps · {pp.next ? `next: ${pp.next.meta.title}` : p.capstones.length ? 'complete, try a capstone challenge' : 'complete'}
                  </span>
                </span>
                <Icon name="chevron" className="size-5 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-accent-ink" />
              </CardLink>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-12 text-xl font-bold text-fg">Topic groups</h2>
      <ul className="stagger mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((g, i) => {
          const inGroup = topicsInGroup(g.id);
          const groupLearned = inGroup.filter((t) => progress[t.id]?.state === 'learned').length;
          const groupWithContent = inGroup.filter((t) => t.status !== 'stub').length;
          return (
            <li key={g.id} style={staggerIndex(i)}>
              <CardLink to={`/topics?group=${g.id}`} className="flex h-full flex-col p-5">
                <span className="flex items-center gap-3">
                  <IconTile name={groupIcon(g.id)} hue="info" />
                  <h3 className="text-lg font-bold text-fg">{g.title}</h3>
                </span>
                <p className="mt-3 flex-1 text-sm text-muted">{g.description}</p>
                <span className="mt-5 block">
                  <ProgressBar value={groupLearned} max={inGroup.length} label={`${g.title}: topics learned`} hue="success" />
                </span>
                <span className="mt-2 flex justify-between text-xs font-medium text-muted">
                  <span>
                    {groupLearned}/{inGroup.length} learned
                  </span>
                  <span>{groupWithContent} with content</span>
                </span>
              </CardLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
