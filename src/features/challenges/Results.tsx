import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { getTopicMeta, loadChallengeSolution } from '@/lib/content';
import type { ChallengeBrief, ChallengeSolution, RubricDimension } from '@/lib/content/schema';
import { RUBRIC_MAX, RUBRIC_MIN } from '@/lib/content/constants';
import { challengesApi } from '@/lib/challenges/client';
import type { Attempt, Review } from '@/lib/challenges/types';
import { RichTextEditor } from '@/features/notes/RichTextEditor';
import { NAV } from '@/app/navItems';
import { Badge } from '@/components/Badge';
import { useConfirm } from '@/components/ConfirmDialog';
import { Icon } from '@/components/Icon';
import { Prose } from '@/components/Prose';
import { Button } from '@/components/ui/Button';
import { Card, Eyebrow } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { segmentClass, segmentGroupClass } from '@/components/ui/controls';
import { AttemptStatusBadge, formatDate, formatDuration, selfMean } from './shared';

const SCORES = Array.from({ length: RUBRIC_MAX - RUBRIC_MIN + 1 }, (_, i) => (RUBRIC_MIN + i) as 1 | 2 | 3 | 4);
const mean = (r: Review) => {
  const v = Object.values(r.scores).map((s) => s.score);
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
};

/** The phrase to give Claude in Claude Code. The short id is enough for it to find the attempt. */
export const reviewRequest = (attempt: Attempt, title: string) => `Review my challenge submission ${attempt.id} (${title})`;

interface Props {
  brief: ChallengeBrief;
  attempt: Attempt;
  onChange: (attempt: Attempt) => void;
}

/** A submitted attempt: the review, your self-assessment, and your answers beside the reference solution. */
export function Results({ brief, attempt, onChange }: Props) {
  const { meta } = brief;
  const navigate = useNavigate();
  const toast = useToast();
  const [confirm, confirmDialog] = useConfirm();
  const [solution, setSolution] = useState<ChallengeSolution | null>(null);

  useEffect(() => {
    void loadChallengeSolution(meta.id).then((s) => setSolution(s ?? null));
  }, [meta.id]);

  const remove = async () => {
    const ok = await confirm({
      title: 'Delete this attempt?',
      message: 'Your answers, self-assessment and any review are deleted for good.',
      confirmLabel: 'Delete attempt',
    });
    if (!ok) return;
    try {
      await challengesApi.remove(attempt.id);
      toast('success', 'Attempt deleted');
      navigate(`/challenges/${meta.id}`);
    } catch (e) {
      toast('error', 'Couldn’t delete the attempt', { description: e instanceof Error ? e.message : undefined });
    }
  };

  const review = attempt.reviews[0];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={meta.title}
        crumbs={[{ label: 'Design challenges', to: NAV.challenges.to }, { label: meta.title, to: `/challenges/${meta.id}` }, { label: 'Results' }]}
        className="mb-4"
        actions={
          <Button variant="ghost" onClick={() => void remove()} leading={<Icon name="trash" className="size-4" />}>
            Delete attempt
          </Button>
        }
      />
      <div className="mb-8 flex flex-wrap items-center gap-2">
        <AttemptStatusBadge status={attempt.status} />
        <Badge>{attempt.mode === 'timed' ? `Timed · ${attempt.timeLimitMin} min` : 'Take-home'}</Badge>
        <Badge icon={<Icon name="clock" className="size-3.5" />}>{formatDuration(attempt.elapsedSec)} spent</Badge>
        <Badge>
          {attempt.hintsRevealed.length}/{brief.hintsHtml.length} hints used
        </Badge>
        {attempt.submittedAt && <span className="text-sm text-muted">Submitted {formatDate(attempt.submittedAt)}</span>}
      </div>

      {review ? <ReviewPanel review={review} rubric={brief.rubric} selfScores={attempt.selfScores} /> : <AskForReview attempt={attempt} title={meta.title} />}

      <SelfAssessment brief={brief} attempt={attempt} onChange={onChange} />

      <h2 className="mt-12 text-2xl font-bold text-fg">Your answers and the reference solution</h2>
      <p className="mt-1 text-sm text-muted">The reference is one good answer, not the only one. Score against the rubric, not against it.</p>
      <div className="mt-6 space-y-8">
        {brief.deliverables.map((d, i) => (
          <section key={d.key} aria-labelledby={`d-${d.key}`}>
            <h3 id={`d-${d.key}`} className="flex items-center gap-3 text-xl font-bold text-fg">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-sm font-bold text-warning-ink">{i + 1}</span>
              {d.title}
            </h3>
            <div className="mt-3 grid gap-4 lg:grid-cols-2">
              <Card className="min-w-0 p-4 sm:p-5">
                <Eyebrow>Your answer</Eyebrow>
                {attempt.sections[d.key]?.replace(/<[^>]+>/g, '').trim() || /<(img|pre)\b/.test(attempt.sections[d.key] ?? '') ? (
                  <RichTextEditor initialHtml={attempt.sections[d.key]!} editable={false} label={`Your answer: ${d.title}`} />
                ) : (
                  <p className="mt-3 text-sm text-muted italic">No answer.</p>
                )}
              </Card>
              <Card className="min-w-0 border-info p-4 sm:p-5">
                <Eyebrow color="text-info-ink">Reference solution</Eyebrow>
                {solution ? <Prose html={solution.byDeliverable[d.key] ?? ''} className="mt-3" /> : <Skeleton className="mt-3 h-24" />}
              </Card>
            </div>
          </section>
        ))}
      </div>

      {solution?.extraHtml && (
        <section aria-labelledby="notes-h" className="mt-10">
          <h2 id="notes-h" className="text-2xl font-bold text-fg">
            About the reference solution
          </h2>
          <Prose html={solution.extraHtml} className="mt-3" />
        </section>
      )}
      {solution && (
        <section aria-labelledby="mistakes-h" className="mt-10 rounded-2xl border border-line bg-warning-soft p-5 sm:p-6">
          <h2 id="mistakes-h" className="flex items-center gap-2 text-xl font-bold text-warning-ink">
            <Icon name="alert" className="size-5" />
            Common mistakes
          </h2>
          <Prose html={solution.commonMistakesHtml} className="mt-3" />
        </section>
      )}

      <section className="mt-10">
        <Eyebrow>Related topics</Eyebrow>
        <ul className="mt-2 flex flex-wrap gap-2">
          {meta.relatedTopics.map((id) => (
            <li key={id}>
              <Link to={`/topics/${id}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-sm font-medium text-fg-soft transition-colors hover:border-info hover:text-info-ink">
                <Icon name="book" className="size-4 text-info" />
                {getTopicMeta(id)?.title ?? id}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {confirmDialog}
    </div>
  );
}

function AskForReview({ attempt, title }: { attempt: Attempt; title: string }) {
  const toast = useToast();
  const text = reviewRequest(attempt, title);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast('success', 'Copied');
    } catch {
      toast('error', 'Couldn’t copy. Select the text instead.');
    }
  };
  return (
    <Card className="flex items-start gap-4 p-5 sm:p-6">
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-special-soft text-special">
        <Icon name="sparkles" className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold text-fg">Not reviewed yet</h2>
        <p className="mt-1 text-sm text-muted">Ask Claude in Claude Code to review it. The review scores every rubric dimension and appears here when it’s done.</p>
        {/* The Copy button sits under the request on phones, so the request gets the full width. */}
        <div className="mt-3 flex flex-col items-start gap-2 sm:flex-row">
          <code className="block w-full min-w-0 flex-1 rounded-lg bg-subtle px-3 py-2 text-sm [overflow-wrap:anywhere] text-fg-soft">{text}</code>
          <Button variant="outline" size="sm" className="shrink-0" onClick={() => void copy()}>
            Copy
          </Button>
        </div>
      </div>
    </Card>
  );
}

function ReviewPanel({ review, rubric, selfScores }: { review: Review; rubric: RubricDimension[]; selfScores: Record<string, number> }) {
  return (
    <section aria-labelledby="review-h" className="rounded-2xl border border-special bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-special-soft text-special-ink">
          <span className="font-display text-2xl font-extrabold">{mean(review)}</span>
          <span className="text-xs font-semibold">/ 4</span>
        </span>
        <div className="min-w-0 flex-1">
          <Eyebrow color="text-special-ink">Claude’s review · {formatDate(review.createdAt)}</Eyebrow>
          <h2 id="review-h" className="sr-only">
            Claude’s review
          </h2>
          <p className="mt-1 text-fg">{review.summary}</p>
        </div>
      </div>

      <div className="table-scroll mt-6" role="region" aria-label="Scores by dimension" tabIndex={0}>
        <table className="w-full text-left text-sm">
          <thead className="text-xs tracking-[0.06em] text-muted uppercase">
            <tr>
              <th className="py-2 pr-4 font-semibold">Dimension</th>
              <th className="py-2 pr-4 font-semibold">Claude</th>
              <th className="py-2 pr-4 font-semibold">You</th>
              <th className="py-2 font-semibold">Why</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rubric.map((d) => {
              const s = review.scores[d.key];
              return (
                <tr key={d.key} className="align-top">
                  <th scope="row" className="py-3 pr-4 font-semibold text-fg">
                    {d.title}
                  </th>
                  <td className="py-3 pr-4 font-bold text-special-ink tabular-nums">{s ? `${s.score}/4` : '–'}</td>
                  <td className="py-3 pr-4 text-fg-soft tabular-nums">{selfScores[d.key] ? `${selfScores[d.key]}/4` : '–'}</td>
                  <td className="py-3 text-fg-soft">{s?.comment}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl bg-success-soft p-4">
          <h3 className="flex items-center gap-2 font-bold text-success-ink">
            <Icon name="check" className="size-4" /> Strengths
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg-soft">
            {review.strengths.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl bg-warning-soft p-4">
          <h3 className="flex items-center gap-2 font-bold text-warning-ink">
            <Icon name="target" className="size-4" /> Gaps
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg-soft">
            {review.gaps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
      {review.nextTopics.length > 0 && (
        <div className="mt-5">
          <Eyebrow>Revisit next</Eyebrow>
          <ul className="mt-2 flex flex-wrap gap-2">
            {review.nextTopics.map((id) => (
              <li key={id}>
                <Link to={`/topics/${id}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-info-soft px-3.5 text-sm font-semibold text-info-ink hover:underline">
                  {getTopicMeta(id)?.title ?? id}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function SelfAssessment({ brief, attempt, onChange }: Props) {
  const toast = useToast();
  const [scores, setScores] = useState<Record<string, number>>(attempt.selfScores);
  const [reflection, setReflection] = useState(attempt.reflection);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(scores) !== JSON.stringify(attempt.selfScores) || reflection !== attempt.reflection;
  const avg = selfMean(scores);

  const save = async () => {
    setSaving(true);
    try {
      onChange(await challengesApi.update(attempt.id, { selfScores: scores, reflection }));
      toast('success', 'Self-assessment saved');
    } catch (e) {
      toast('error', 'Couldn’t save', { description: e instanceof Error ? e.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="self-h" className="mt-8 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="self-h" className="text-xl font-bold text-fg">
          Score yourself
        </h2>
        {avg !== null && (
          <span className="text-sm font-semibold text-insight-ink">
            Your mean: {avg}/4 ({Object.keys(scores).length}/{brief.rubric.length} scored)
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">Compare your answers with the reference below, then score each dimension honestly.</p>
      <ul className="mt-5 space-y-5">
        {brief.rubric.map((d) => (
          <li key={d.key} className="border-t border-line pt-5 first:border-0 first:pt-0">
            <fieldset>
              <legend className="font-bold text-fg">{d.title}</legend>
              <Prose html={d.descriptionHtml} className="mt-1 text-sm prose-p:my-1" />
              <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                {SCORES.filter((s) => d.anchors[s]).map((s) => (
                  <div key={s} className="rounded-lg bg-subtle px-3 py-2">
                    <dt className="inline font-semibold text-fg">{s}: </dt>
                    <dd className="inline text-fg-soft" dangerouslySetInnerHTML={{ __html: d.anchors[s]! }} />
                  </div>
                ))}
              </dl>
              <div className={`${segmentGroupClass} mt-3`}>
                {SCORES.map((s) => (
                  <label key={s} className={`${segmentClass} min-w-11 justify-center`}>
                    <input type="radio" name={`self-${d.key}`} className="sr-only" checked={scores[d.key] === s} onChange={() => setScores({ ...scores, [d.key]: s })} />
                    {s}
                    <span className="sr-only"> out of 4 for {d.title}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </li>
        ))}
      </ul>
      <label htmlFor="reflection" className="mt-6 block font-bold text-fg">
        Reflection
      </label>
      <p className="text-sm text-muted">What would you do differently next time?</p>
      <textarea
        id="reflection"
        value={reflection}
        onChange={(e) => setReflection(e.target.value)}
        rows={4}
        className="mt-2 w-full rounded-lg border border-line bg-surface p-3 text-sm text-fg shadow-xs focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent-soft focus-visible:outline-none"
      />
      <Button className="mt-4" onClick={() => void save()} loading={saving} disabled={!dirty}>
        Save self-assessment
      </Button>
    </section>
  );
}
