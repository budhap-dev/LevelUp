import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChallengeBrief } from '@/lib/content/schema';
import { ApiError, challengesApi } from '@/lib/challenges/client';
import type { Attempt, DraftUpdate } from '@/lib/challenges/types';
import { RichTextEditor } from '@/features/notes/RichTextEditor';
import { NAV } from '@/app/navItems';
import { useConfirm } from '@/components/ConfirmDialog';
import { Icon } from '@/components/Icon';
import { Prose } from '@/components/Prose';
import { Button } from '@/components/ui/Button';
import { Card, Eyebrow } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { formatClock } from './shared';

export const SAVE_DELAY_MS = 1500;
/** Take-home attempts save the time spent at least this often, even without edits. */
const ELAPSED_SAVE_EVERY_SEC = 60;
const WARN_AT_SEC = [600, 120];

type SaveState = 'saved' | 'pending' | 'saving' | 'error';

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
/** Editor HTML with any visible text, or a diagram. */
const hasAnswer = (html: string | undefined) => !!html && (/<(img|figure|pre)\b/.test(html) || html.replace(/<[^>]+>/g, '').trim().length > 0);

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

interface Props {
  brief: ChallengeBrief;
  attempt: Attempt;
  onSubmitted: (attempt: Attempt) => void;
  onLocked: () => void;
}

/** Answer a challenge deliverable by deliverable. Saves as you type; a timed attempt submits itself at the deadline. */
export function Workspace({ brief, attempt, onSubmitted, onLocked }: Props) {
  const { meta, deliverables } = brief;
  const toast = useToast();
  const [confirm, confirmDialog] = useConfirm();
  const online = useOnline();

  const [active, setActive] = useState(() => deliverables.find((d) => !hasAnswer(attempt.sections[d.key]))?.key ?? deliverables[0]!.key);
  const sections = useRef<Record<string, string>>({ ...attempt.sections });
  const [answered, setAnswered] = useState(() => new Set(deliverables.filter((d) => hasAnswer(attempt.sections[d.key])).map((d) => d.key)));
  const [hints, setHints] = useState<number[]>(attempt.hintsRevealed);
  const [save, setSave] = useState<{ state: SaveState; error?: string }>({ state: 'saved' });
  const [submitting, setSubmitting] = useState(false);

  // ----- Time -----
  const timed = attempt.mode === 'timed' && attempt.timeLimitMin !== null;
  const deadline = timed ? Date.parse(attempt.startedAt) + attempt.timeLimitMin! * 60_000 : 0;
  const [now, setNow] = useState(() => Date.now());
  const activeSec = useRef(attempt.elapsedSec);
  const lastSavedElapsed = useRef(attempt.elapsedSec);
  const elapsed = useCallback(
    () => (timed ? Math.min(Math.round((Date.now() - Date.parse(attempt.startedAt)) / 1000), attempt.timeLimitMin! * 60) : activeSec.current),
    [timed, attempt.startedAt, attempt.timeLimitMin],
  );

  // ----- Saving: one request at a time, so they land in order -----
  const pending = useRef<DraftUpdate | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const submitted = useRef(false);
  const callbacks = useRef({ onLocked, onSubmitted, toast });
  callbacks.current = { onLocked, onSubmitted, toast };

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const update = pending.current;
    pending.current = null;
    if (!update || submitted.current) return queue.current;
    queue.current = queue.current.then(async () => {
      setSave({ state: 'saving' });
      const elapsedSec = elapsed();
      try {
        await challengesApi.update(attempt.id, { ...update, elapsedSec });
        lastSavedElapsed.current = elapsedSec;
        setSave(pending.current ? { state: 'pending' } : { state: 'saved' });
      } catch (e) {
        // Keep the unsaved change; anything typed since is newer and wins.
        pending.current = { ...update, ...pending.current };
        if (e instanceof ApiError && e.status === 401) callbacks.current.onLocked();
        setSave({ state: 'error', error: message(e) });
      }
    });
    return queue.current;
  }, [attempt.id, elapsed]);

  const schedule = useCallback(
    (update: DraftUpdate) => {
      pending.current = { ...pending.current, ...update };
      setSave({ state: 'pending' });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
    },
    [flush],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (save.state === 'saved') return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [save.state]);

  const doSubmit = useCallback(
    async (auto: boolean) => {
      if (submitted.current) return;
      submitted.current = true;
      setSubmitting(true);
      clearTimeout(timer.current);
      pending.current = null;
      await queue.current;
      try {
        const result = await challengesApi.submit(attempt.id, { sections: sections.current, elapsedSec: elapsed() });
        callbacks.current.toast(auto ? 'warning' : 'success', auto ? 'Time’s up: your attempt was submitted' : 'Attempt submitted');
        window.scrollTo({ top: 0 });
        callbacks.current.onSubmitted(result);
      } catch (e) {
        submitted.current = false;
        setSubmitting(false);
        if (e instanceof ApiError && e.status === 401) callbacks.current.onLocked();
        setSave({ state: 'error', error: message(e) });
      }
    },
    [attempt.id, elapsed],
  );

  // Clock: count active time on take-home attempts, warn and auto-submit on timed ones.
  const warned = useRef(new Set<number>());
  useEffect(() => {
    const tick = setInterval(() => {
      setNow(Date.now());
      if (!timed && document.visibilityState === 'visible') {
        activeSec.current += 1;
        if (activeSec.current - lastSavedElapsed.current >= ELAPSED_SAVE_EVERY_SEC && !pending.current) schedule({});
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [timed, schedule]);

  const remaining = timed ? Math.max(0, Math.round((deadline - now) / 1000)) : 0;
  useEffect(() => {
    if (!timed) return;
    if (remaining <= 0) {
      void doSubmit(true);
      return;
    }
    for (const at of WARN_AT_SEC) {
      if (remaining <= at && !warned.current.has(at)) {
        WARN_AT_SEC.filter((t) => t >= at).forEach((t) => warned.current.add(t));
        toast('warning', `${Math.ceil(remaining / 60)} minutes left`, { description: 'The attempt submits itself when time is up.' });
      }
    }
  }, [timed, remaining, doSubmit, toast]);

  // ----- Answers and hints -----
  const onEdit = (key: string) => (html: string) => {
    sections.current = { ...sections.current, [key]: html };
    setAnswered((prev) => {
      const next = new Set(prev);
      if (hasAnswer(html)) next.add(key);
      else next.delete(key);
      return next;
    });
    schedule({ sections: sections.current });
  };

  const revealHint = () => {
    const next = brief.hintsHtml.findIndex((_, i) => !hints.includes(i));
    if (next === -1) return;
    const updated = [...hints, next];
    setHints(updated);
    schedule({ hintsRevealed: updated });
  };

  const submit = async () => {
    const missing = deliverables.filter((d) => !answered.has(d.key));
    const ok = await confirm({
      title: 'Submit this attempt?',
      message: (
        <>
          You can’t change your answers afterwards. The reference solution and full rubric are shown next.
          {missing.length > 0 && (
            <span className="mt-2 block font-medium text-warning-ink">
              {missing.length} of {deliverables.length} deliverables have no answer yet.
            </span>
          )}
        </>
      ),
      confirmLabel: 'Submit attempt',
      tone: 'default',
    });
    if (ok) await doSubmit(false);
  };

  const index = deliverables.findIndex((d) => d.key === active);
  const current = deliverables[index]!;
  const lowTime = timed && remaining <= WARN_AT_SEC[1]!;

  const status =
    save.state === 'saving' ? 'Saving…' : save.state === 'pending' ? 'Unsaved changes' : save.state === 'error' ? `Not saved: ${save.error}` : 'All changes saved';

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={meta.title}
        crumbs={[{ label: 'Design challenges', to: NAV.challenges.to }, { label: meta.title, to: `/challenges/${meta.id}` }, { label: 'Attempt' }]}
        className="mb-4"
        actions={
          <>
            <span
              role="timer"
              aria-label={timed ? 'Time left' : 'Time spent'}
              className={`inline-flex h-11 items-center gap-2 rounded-lg border px-3 font-mono text-base font-semibold tabular-nums ${
                lowTime ? 'border-danger bg-danger-soft text-danger-ink' : timed ? 'border-warning bg-warning-soft text-warning-ink' : 'border-line bg-surface text-fg-soft'
              }`}
            >
              <Icon name="clock" className="size-4" />
              {timed ? formatClock(remaining) : formatClock(activeSec.current)}
            </span>
            <Button onClick={() => void submit()} loading={submitting} leading={<Icon name="check" className="size-4" />}>
              Submit
            </Button>
          </>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-3 text-sm">
        <p role="status" className={`flex items-center gap-1.5 ${save.state === 'error' ? 'font-medium text-danger-ink' : 'text-muted'}`}>
          {save.state === 'error' && <Icon name="alert" className="size-4" />}
          {status}
        </p>
        {save.state === 'error' && (
          <Button size="sm" variant="outline" onClick={() => void flush()} leading={<Icon name="refresh" className="size-4" />}>
            Retry
          </Button>
        )}
        {!online && (
          <p role="alert" className="rounded-lg bg-warning-soft px-3 py-1.5 font-medium text-warning-ink">
            You’re offline. Keep writing; changes save when you reconnect.
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="space-y-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
          <nav aria-label="Deliverables">
            <Eyebrow className="mb-2">
              Deliverables · {answered.size}/{deliverables.length}
            </Eyebrow>
            <ol className="flex flex-wrap gap-1 lg:flex-col">
              {deliverables.map((d, i) => {
                const isActive = d.key === active;
                return (
                  <li key={d.key}>
                    <button
                      type="button"
                      aria-current={isActive ? 'step' : undefined}
                      onClick={() => {
                        void flush();
                        setActive(d.key);
                      }}
                      className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm transition-colors ${
                        isActive ? 'bg-accent-soft font-semibold text-accent-ink' : 'text-fg-soft hover:bg-subtle hover:text-fg'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${answered.has(d.key) ? 'bg-success-soft text-success-ink' : 'bg-subtle text-muted'}`}
                      >
                        {answered.has(d.key) ? <Icon name="check" className="size-3.5" /> : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">{d.title}</span>
                      {answered.has(d.key) && <span className="sr-only">(answered)</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <Card className="p-4">
            <Eyebrow>
              Hints · {hints.length}/{brief.hintsHtml.length} used
            </Eyebrow>
            {hints.length > 0 && (
              <ol className="mt-3 space-y-2 text-sm">
                {[...hints].sort((a, b) => a - b).map((i) => (
                  <li key={i} className="rounded-lg bg-warning-soft p-2.5 text-fg-soft">
                    <span className="font-semibold text-warning-ink">Hint {i + 1}. </span>
                    <span dangerouslySetInnerHTML={{ __html: brief.hintsHtml[i]! }} />
                  </li>
                ))}
              </ol>
            )}
            {hints.length < brief.hintsHtml.length && (
              <Button size="sm" variant="secondary" className="mt-3 w-full" onClick={revealHint}>
                Reveal hint {hints.length + 1}
              </Button>
            )}
            <p className="mt-2 text-xs text-muted">Hints you use are noted on the attempt.</p>
          </Card>
        </aside>

        <section aria-labelledby="deliverable-h" className="min-w-0">
          <details className="mb-6 rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <summary className="cursor-pointer text-sm font-semibold text-fg">The brief: scenario, requirements and constraints</summary>
            <div className="mt-4 space-y-4">
              <Prose html={brief.scenarioHtml} />
              <h3 className="font-bold text-fg">Requirements</h3>
              <Prose html={brief.requirementsHtml} />
              <h3 className="font-bold text-fg">Constraints</h3>
              <Prose html={brief.constraintsHtml} />
            </div>
          </details>

          <Eyebrow color="text-warning-ink">
            Deliverable {index + 1} of {deliverables.length}
          </Eyebrow>
          <h2 id="deliverable-h" className="mt-1 text-2xl font-bold text-fg">
            {current.title}
          </h2>
          <Prose html={current.promptHtml} className="mt-2 text-fg-soft prose-p:my-1" />

          <div className="mt-4 rounded-2xl border border-line bg-surface px-4 shadow-sm">
            <RichTextEditor
              key={current.key}
              initialHtml={sections.current[current.key] ?? ''}
              onChange={onEdit(current.key)}
              label={`Your answer: ${current.title}`}
              placeholder="Write your answer. Add a Mermaid or draw.io diagram from the toolbar."
              minHeight="min-h-[45vh]"
            />
          </div>

          <div className="mt-4 flex flex-wrap justify-between gap-3">
            <Button
              variant="outline"
              disabled={index === 0}
              onClick={() => {
                void flush();
                setActive(deliverables[index - 1]!.key);
              }}
              leading={<Icon name="back" className="size-4" />}
            >
              Previous
            </Button>
            {index < deliverables.length - 1 ? (
              <Button
                variant="secondary"
                onClick={() => {
                  void flush();
                  setActive(deliverables[index + 1]!.key);
                }}
                trailing={<Icon name="arrowRight" className="size-4" />}
              >
                Next: {deliverables[index + 1]!.title}
              </Button>
            ) : (
              <Button onClick={() => void submit()} loading={submitting} leading={<Icon name="check" className="size-4" />}>
                Submit attempt
              </Button>
            )}
          </div>
        </section>
      </div>
      {confirmDialog}
    </div>
  );
}
