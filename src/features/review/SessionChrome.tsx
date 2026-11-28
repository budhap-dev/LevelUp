import { useEffect, useMemo, useRef } from 'react';
import { useProgress } from '@/lib/progress/react';
import type { Rating } from '@/lib/progress/types';
import { RATINGS, formatInterval, review } from '@/lib/srs/sm2';
import type { SessionCard, Tally } from './useReviewSession';
import { Button } from '@/components/ui/Button';
import { confettiFrom } from '@/components/ui/confetti';
import { HUE, type Hue } from '@/components/ui/hues';
import { SuccessIllustration } from '@/components/ui/illustrations';

/** Again is an error (red), Hard a warning (amber), Good correct (green), Easy an achievement (purple). */
const RATING_STYLE: Record<Rating, { label: string; help: string; hue: Hue }> = {
  again: { label: 'Again', help: "Didn't know it", hue: 'danger' },
  hard: { label: 'Hard', help: 'Got there, with effort', hue: 'warning' },
  good: { label: 'Good', help: 'Knew it', hue: 'success' },
  easy: { label: 'Easy', help: 'Instant and complete', hue: 'special' },
};

/** Again / Hard / Good / Easy, each showing when the card would come back. Keys 1–4. */
export function RatingBar({ card, onRate }: { card: SessionCard; onRate: (r: Rating) => void }) {
  const existing = useProgress((d) => d.reviews[card.cardId]);
  const intervals = useMemo(() => {
    const now = new Date();
    return Object.fromEntries(RATINGS.map((r) => [r, formatInterval(review(existing, card.cardId, card.kind, r, now), now)])) as Record<Rating, string>;
  }, [existing, card.cardId, card.kind]);

  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 animate-page-in border-t border-line bg-canvas px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:mx-0 sm:px-0">
      <p id="rate-help" className="mb-2 text-center text-sm text-muted">
        How well did you know it?
      </p>
      <div role="group" aria-describedby="rate-help" className="grid grid-cols-4 gap-2">
        {RATINGS.map((r, i) => (
          <button
            key={r}
            type="button"
            onClick={() => onRate(r)}
            aria-keyshortcuts={String(i + 1)}
            title={`${RATING_STYLE[r].help} (key ${i + 1})`}
            className={`flex min-h-16 flex-col items-center justify-center rounded-xl border-2 px-2 py-2.5 transition-[transform,box-shadow] duration-200 ease-(--ease-out-soft) hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 ${
              HUE[RATING_STYLE[r].hue].border
            } ${HUE[RATING_STYLE[r].hue].soft} ${HUE[RATING_STYLE[r].hue].ink}`}
          >
            <span className="text-sm font-bold">{RATING_STYLE[r].label}</span>
            <span className="mt-0.5 text-xs font-medium">
              <span className="sr-only">next review in </span>
              {intervals[r]}
            </span>
            <kbd className="mt-1 hidden rounded border border-current px-1 font-sans text-[10px] leading-4 sm:block">{i + 1}</kbd>
          </button>
        ))}
      </div>
    </div>
  );
}

export function SessionHeader({ position, total, onEnd }: { position: number; total: number; onEnd: () => void }) {
  return (
    <div className="flex items-center gap-4">
      <div className="flex-1">
        <div className="flex justify-between text-xs text-muted">
          <span aria-live="polite">
            Card {Math.min(position + 1, total)} of {total}
          </span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
          <div
            className="h-full origin-left rounded-full bg-insight transition-transform duration-500 ease-(--ease-out-soft)"
            style={{ transform: `scaleX(${position / Math.max(total, 1)})` }}
          />
        </div>
      </div>
      <Button variant="ghost" size="sm" onClick={onEnd}>
        End session
      </Button>
    </div>
  );
}

export function SessionSummary({
  tally,
  cardIds,
  onRestart,
  onSetup,
}: {
  tally: Tally;
  cardIds: string[];
  onRestart: () => void;
  onSetup: () => void;
}) {
  const reviews = useProgress((d) => d.reviews);
  const reviewed = Object.values(tally).reduce((a, b) => a + b, 0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    headingRef.current?.focus(); // announce the result once
    if (reviewed) confettiFrom(artRef.current);
  }, []); // once, on arrival
  const nextDue = useMemo(() => {
    const dates = cardIds.map((id) => reviews[id]?.dueAt).filter((d): d is string => !!d).sort();
    return dates[0];
  }, [cardIds, reviews]);

  return (
    <div className="animate-page-in rounded-2xl border border-line bg-surface p-6 text-center shadow-sm sm:p-10">
      <div ref={artRef} className="mx-auto w-48 animate-pop">
        <SuccessIllustration />
      </div>
      <h2 className="mt-4 text-2xl font-extrabold text-fg focus:outline-none" tabIndex={-1} ref={headingRef}>
        {reviewed ? 'Session complete' : 'Session ended'}
      </h2>
      <p className="mt-1 text-muted">
        {reviewed} review{reviewed === 1 ? '' : 's'}
        {nextDue && ` · next due ${new Date(nextDue).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`}
      </p>
      <dl className="mx-auto mt-6 grid max-w-md grid-cols-4 gap-2">
        {RATINGS.map((r) => (
          <div key={r} className={`rounded-xl p-3 ${HUE[RATING_STYLE[r].hue].soft}`}>
            <dt className={`text-xs font-semibold ${HUE[RATING_STYLE[r].hue].ink}`}>{RATING_STYLE[r].label}</dt>
            <dd className="mt-1 font-display text-2xl font-extrabold text-fg tabular-nums">{tally[r]}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={onRestart}>Start another session</Button>
        <Button variant="outline" onClick={onSetup}>
          Change topics
        </Button>
      </div>
    </div>
  );
}
