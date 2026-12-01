import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLoaderData, useNavigate } from 'react-router';
import { getTopicMeta } from '@/lib/content';
import { challengePaths } from '@/lib/paths';
import type { ChallengeBrief } from '@/lib/content/schema';
import { ApiError, challengesApi } from '@/lib/challenges/client';
import type { AttemptMode, AttemptSummary } from '@/lib/challenges/types';
import { NAV } from '@/app/navItems';
import { Badge } from '@/components/Badge';
import { Icon } from '@/components/Icon';
import { LockScreen } from '@/components/LockScreen';
import { Prose } from '@/components/Prose';
import { Button } from '@/components/ui/Button';
import { Card, Eyebrow } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { segmentClass, segmentGroupClass } from '@/components/ui/controls';
import { AREA_ICON, AttemptStatusBadge, ChallengeLevelBadge, areaTitle, formatDate, formatDuration, selfMean, useServerAccess } from './shared';

export { challengeLoader as loader } from './shared';

function BriefSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10 first:mt-0">
      <h2 id={id} className="text-2xl font-bold text-fg">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** A challenge's brief, your attempts at it, and where to start a new one. */
export function ChallengePage() {
  const brief = useLoaderData() as ChallengeBrief;
  const { meta } = brief;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={meta.title}
        icon={AREA_ICON[meta.area]}
        hue={NAV.challenges.hue}
        crumbs={[{ label: 'Design challenges', to: NAV.challenges.to }, { label: areaTitle(meta.area) }]}
        description={meta.summary}
      />
      <div className="mb-8 -mt-4 flex flex-wrap gap-2">
        <ChallengeLevelBadge level={meta.level} />
        <Badge icon={<Icon name="clock" className="size-3.5" />}>{meta.timedMinutes} min timed</Badge>
        <Badge>~{meta.takeHomeHours} h take-home</Badge>
        <Badge>{brief.deliverables.length} deliverables</Badge>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <article className="min-w-0">
          <BriefSection id="scenario-h" title="Scenario">
            <Prose html={brief.scenarioHtml} />
          </BriefSection>
          <BriefSection id="requirements-h" title="Requirements">
            <Prose html={brief.requirementsHtml} />
          </BriefSection>
          <BriefSection id="constraints-h" title="Constraints">
            <Prose html={brief.constraintsHtml} />
          </BriefSection>
          <BriefSection id="deliverables-h" title="Deliverables">
            <ol className="space-y-3">
              {brief.deliverables.map((d, i) => (
                <li key={d.key}>
                  <Card className="flex gap-4 p-4">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-sm font-bold text-warning-ink">{i + 1}</span>
                    <span className="min-w-0">
                      <h3 className="font-bold text-fg">{d.title}</h3>
                      <Prose html={d.promptHtml} className="mt-1 text-sm prose-p:my-1" />
                    </span>
                  </Card>
                </li>
              ))}
            </ol>
          </BriefSection>
          <BriefSection id="rubric-h" title="How it's scored">
            <p className="text-sm text-muted">Each dimension is scored 1 (weak) to 4 (strong). What each score looks like is shown after you submit.</p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {brief.rubric.map((r) => (
                <li key={r.key}>
                  <Card className="h-full p-4">
                    <h3 className="font-bold text-fg">{r.title}</h3>
                    <Prose html={r.descriptionHtml} className="mt-1 text-sm prose-p:my-1" />
                  </Card>
                </li>
              ))}
            </ul>
          </BriefSection>
        </article>

        <aside className="space-y-6 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
          <AttemptsPanel brief={brief} />
          <Card className="p-5">
            <Eyebrow>Related topics</Eyebrow>
            <ul className="mt-3 space-y-1">
              {meta.relatedTopics.map((id) => (
                <li key={id}>
                  <Link to={`/topics/${id}`} className="flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm font-medium text-fg-soft transition-colors hover:bg-subtle hover:text-accent-ink">
                    <Icon name="book" className="size-4 text-info" />
                    {getTopicMeta(id)?.title ?? id}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <PathsCard brief={brief} />
        </aside>
      </div>
    </div>
  );
}

/** The learning paths this challenge fits, with the ones it caps off first. */
function PathsCard({ brief }: { brief: ChallengeBrief }) {
  const fits = challengePaths(brief.meta);
  if (!fits.length) return null;
  return (
    <Card className="p-5">
      <Eyebrow>Learning paths</Eyebrow>
      <ul className="mt-3 space-y-1">
        {fits.map(({ path, capstone }) => (
          <li key={path.id}>
            <Link
              to={`/paths/${path.id}`}
              className="flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm font-medium text-fg-soft transition-colors hover:bg-subtle hover:text-accent-ink"
            >
              <Icon name={NAV.paths.icon} className="size-4 shrink-0 text-info" />
              <span className="min-w-0 flex-1">{path.title}</span>
              {capstone && <Badge tone="warning">Capstone</Badge>}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function AttemptsPanel({ brief }: { brief: ChallengeBrief }) {
  const { meta } = brief;
  const navigate = useNavigate();
  const { access, setAccess } = useServerAccess();
  const [attempts, setAttempts] = useState<AttemptSummary[] | null>(null);
  const [mode, setMode] = useState<AttemptMode>('timed');
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (access !== 'unlocked') return;
    const ctrl = new AbortController();
    challengesApi.list(meta.id, ctrl.signal).then(setAttempts, (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) setAccess('locked');
      else if (!ctrl.signal.aborted) setError(e instanceof Error ? e.message : 'Couldn’t load your attempts');
    });
    return () => ctrl.abort();
  }, [access, meta.id, setAccess]);

  if (access === 'checking') return <ListSkeleton rows={2} />;
  if (access === 'locked') return <LockScreen embedded title="Unlock to start" onUnlocked={() => setAccess('unlocked')} />;

  const draft = attempts?.find((a) => a.status === 'draft');
  const start = async () => {
    setStarting(true);
    setError(null);
    try {
      const a = await challengesApi.create({ challengeId: meta.id, mode, timeLimitMin: mode === 'timed' ? meta.timedMinutes : undefined });
      navigate(`/challenges/${meta.id}/attempts/${a.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t start the attempt');
      setStarting(false);
    }
  };

  return (
    <Card className="p-5">
      {draft ? (
        <>
          <Eyebrow color="text-warning-ink">In progress</Eyebrow>
          <p className="mt-2 text-sm text-fg-soft">
            {draft.mode === 'timed' ? `Timed (${draft.timeLimitMin} min)` : 'Take-home'} attempt started {formatDate(draft.startedAt)}.
          </p>
          <Button className="mt-4 w-full" onClick={() => navigate(`/challenges/${meta.id}/attempts/${draft.id}`)} trailing={<Icon name="arrowRight" className="size-4" />}>
            Continue attempt
          </Button>
        </>
      ) : (
        <>
          <Eyebrow>Start an attempt</Eyebrow>
          <fieldset className={`${segmentGroupClass} mt-3 w-full`}>
            <legend className="sr-only">Mode</legend>
            <label className={`${segmentClass} flex-1 justify-center`}>
              <input type="radio" name="mode" className="sr-only" checked={mode === 'timed'} onChange={() => setMode('timed')} />
              Timed
            </label>
            <label className={`${segmentClass} flex-1 justify-center`}>
              <input type="radio" name="mode" className="sr-only" checked={mode === 'take-home'} onChange={() => setMode('take-home')} />
              Take-home
            </label>
          </fieldset>
          <p className="mt-3 text-sm text-muted">
            {mode === 'timed'
              ? `${meta.timedMinutes} minutes, like an interview. The clock keeps running if you leave, and the attempt submits itself when time is up.`
              : `No clock. Plan on about ${meta.takeHomeHours} hours; the time you spend on the page is recorded.`}
          </p>
          <Button className="mt-4 w-full" loading={starting} disabled={attempts === null && !error} onClick={() => void start()} leading={<Icon name="play" className="size-4" />}>
            Start {mode === 'timed' ? 'timed' : 'take-home'} attempt
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger-ink">
          {error}
        </p>
      )}

      {attempts && attempts.some((a) => a.status !== 'draft') && (
        <div className="mt-6 border-t border-line pt-4">
          <Eyebrow>Your attempts</Eyebrow>
          <ul className="mt-2 space-y-1">
            {attempts
              .filter((a) => a.status !== 'draft')
              .map((a) => {
                const self = selfMean(a.selfScores);
                return (
                  <li key={a.id}>
                    <Link
                      to={`/challenges/${meta.id}/attempts/${a.id}`}
                      className="flex flex-col gap-1 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-subtle"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-medium text-fg">{formatDate(a.submittedAt ?? a.startedAt)}</span>
                        <AttemptStatusBadge status={a.status} />
                      </span>
                      <span className="text-xs text-muted">
                        {a.mode === 'timed' ? 'Timed' : 'Take-home'} · {formatDuration(a.elapsedSec)}
                        {self !== null && ` · self ${self}/4`}
                        {a.reviewScore !== null && ` · Claude ${a.reviewScore}/4`}
                      </span>
                    </Link>
                  </li>
                );
              })}
          </ul>
        </div>
      )}
    </Card>
  );
}
