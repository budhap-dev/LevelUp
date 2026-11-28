import type { Question } from '@/lib/content/schema';
import { LevelBadge } from '@/components/Badge';
import { Prose } from '@/components/Prose';
import { Icon, type IconName } from '@/components/Icon';
import { useProgress, useProgressController } from '@/lib/progress/react';
import { BookmarkIcon } from './TopicToolbar';

export function QuestionBookmark({ q }: { q: Question }) {
  const progress = useProgressController();
  const id = `${q.topicId}#q-${q.id}`;
  const bookmarked = useProgress((d) => !!d.bookmarks[id]);
  return (
    <button
      type="button"
      aria-pressed={bookmarked}
      aria-label={bookmarked ? 'Remove bookmark for this question' : 'Bookmark this question'}
      title={bookmarked ? 'Bookmarked' : 'Bookmark'}
      onClick={() => progress.toggleBookmark({ topicId: q.topicId, anchor: `q-${q.id}`, label: q.question })}
      className={`flex size-10 items-center justify-center rounded-lg transition-colors ${bookmarked ? 'bg-special-soft text-special-ink' : 'text-muted hover:bg-subtle hover:text-fg'}`}
    >
      <BookmarkIcon filled={bookmarked} className={`size-4.5 ${bookmarked ? 'animate-pop' : ''}`} />
    </button>
  );
}

function Bullets({ title, items, icon, iconClass }: { title: string; items: string[]; icon: IconName; iconClass: string }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-5">
      <h4 className="flex items-center gap-2 text-sm font-bold text-fg">
        <Icon name={icon} className={`size-4 ${iconClass}`} />
        {title}
      </h4>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg-soft">
        {items.map((html, i) => (
          <li key={i} dangerouslySetInnerHTML={{ __html: html }} />
        ))}
      </ul>
    </div>
  );
}

/** Model answer, what the interviewer is looking for, follow-ups and red flags. Shared with Interview Mode. */
export function AnswerBody({ q }: { q: Question }) {
  return (
    <>
      <div className="-mt-1 flex items-center justify-between">
        <h4 className="text-sm font-semibold text-fg">Model answer</h4>
        <QuestionBookmark q={q} />
      </div>
      <Prose html={q.modelAnswerHtml} className="mt-2 text-[0.95rem]" />
      <div className="mt-5 rounded-xl border-l-4 border-info bg-info-soft p-4">
        <h4 className="flex items-center gap-2 text-sm font-bold text-info-ink">
          <Icon name="target" className="size-4" />
          What the interviewer is looking for
        </h4>
        <Prose html={q.lookingForHtml} className="mt-2 text-sm" />
      </div>
      <Bullets title="Follow-ups" items={q.followUpsHtml} icon="chat" iconClass="text-info" />
      <Bullets title="Red flags" items={q.redFlagsHtml} icon="alert" iconClass="text-danger" />
    </>
  );
}

/** Questions collapsed by default so you can try answering before reading. */
export function QuestionList({ questions }: { questions: Question[] }) {
  return (
    <ol className="mt-6 space-y-3">
      {questions.map((q, i) => (
        <li key={q.id} id={`q-${q.id}`} className="scroll-mt-[calc(var(--header-h)+4rem)]">
          <details className="animated group rounded-2xl border border-line bg-surface shadow-xs transition-[border-color,box-shadow] duration-300 open:border-accent open:shadow-md hover:shadow-sm">
            <summary className="flex cursor-pointer list-none items-start gap-3 rounded-2xl p-4 transition-colors hover:bg-subtle sm:p-5 [&::-webkit-details-marker]:hidden">
              <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-subtle text-xs font-bold text-fg-soft tabular-nums transition-colors group-open:bg-accent group-open:text-on-accent">
                {i + 1}
              </span>
              <span className="sr-only">{i + 1}.</span>
              <span className="flex-1 pt-0.5 font-semibold text-fg">{q.question}</span>
              <LevelBadge level={q.level} />
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 size-4 shrink-0 text-muted transition-transform duration-300 ease-(--ease-out-expo) group-open:rotate-180">
                <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" />
              </svg>
            </summary>
            <div className="border-t border-line p-4 sm:p-5">
              <AnswerBody q={q} />
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}
