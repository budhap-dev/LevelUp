import { useState } from 'react';
import type { TopicMeta } from '@/lib/content/schema';
import { Icon } from '@/components/Icon';
import { buttonClass } from '@/components/ui/Button';
import { confettiFrom } from '@/components/ui/confetti';
import { segmentGroupClass } from '@/components/ui/controls';
import { useToast } from '@/components/ui/Toast';
import { useProgress, useProgressController } from '@/lib/progress/react';
import type { TopicState } from '@/lib/progress/types';
import { scrollToAnchor } from './useActiveSection';

/** Each status in its meaning colour (learning blue, learned green, revision amber), as a tint so the text stays AA. */
const STATES: { value: TopicState; label: string; checked: string }[] = [
  { value: 'in-progress', label: 'Learning', checked: 'has-checked:bg-info-soft has-checked:text-info-ink has-checked:ring-info' },
  { value: 'learned', label: 'Learned', checked: 'has-checked:bg-success-soft has-checked:text-success-ink has-checked:ring-success' },
  { value: 'needs-revision', label: 'Needs revision', checked: 'has-checked:bg-warning-soft has-checked:text-warning-ink has-checked:ring-warning' },
];

const segment =
  'flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium text-fg-soft ring-inset transition-[background-color,color,transform] duration-200 ease-(--ease-out-soft) ' +
  'hover:bg-subtle hover:text-fg active:scale-[0.97] has-checked:font-semibold has-checked:ring-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent';

const ANNOUNCE: Partial<Record<TopicState, string>> = {
  learned: 'Marked as learned',
  'needs-revision': 'Marked as needing revision',
  'in-progress': 'Marked as learning',
};

export function BookmarkIcon({ filled, className = 'size-5' }: { filled: boolean; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
      <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" />
    </svg>
  );
}

/** Status (learning / learned / needs revision), bookmark and notes shortcut for a topic. */
export function TopicToolbar({ meta }: { meta: TopicMeta }) {
  const progress = useProgressController();
  const state = useProgress((d) => d.topics[meta.id]?.state);
  const bookmarked = useProgress((d) => !!d.bookmarks[meta.id]);
  const hasNote = useProgress((d) => !!d.notes[meta.id]);
  const [announcement, setAnnouncement] = useState('');
  const toast = useToast();
  const current: TopicState = state && state !== 'not-started' ? state : 'in-progress';

  return (
    <div className="mt-6 flex flex-wrap items-center gap-2.5">
      {meta.status !== 'stub' && (
        <fieldset className={segmentGroupClass}>
          <legend className="sr-only">Your status for this topic</legend>
          {STATES.map((s) => (
            <label key={s.value} className={`${segment} ${s.checked}`}>
              <input
                type="radio"
                name={`state-${meta.id}`}
                value={s.value}
                checked={current === s.value}
                onChange={(e) => {
                  progress.setTopicState(meta.id, s.value);
                  setAnnouncement(ANNOUNCE[s.value] ?? '');
                  if (s.value === 'learned') {
                    // A small celebration; the status line above already tells screen readers.
                    confettiFrom(e.currentTarget.parentElement);
                    toast('success', 'Topic learned', { description: `${meta.title} now counts towards your paths.`, silent: true });
                  }
                }}
                className="sr-only"
              />
              {s.value === 'learned' && current === 'learned' && (
                <svg aria-hidden="true" viewBox="0 0 24 24" className="check-draw size-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              )}
              {s.label}
            </label>
          ))}
        </fieldset>
      )}

      <button
        type="button"
        aria-pressed={bookmarked}
        onClick={() => {
          const added = progress.toggleBookmark({ topicId: meta.id, label: meta.title });
          setAnnouncement(added ? 'Bookmarked' : 'Bookmark removed');
        }}
        className={buttonClass({ variant: bookmarked ? 'special' : 'outline', size: 'sm' })}
      >
        <BookmarkIcon filled={bookmarked} className={`size-4 ${bookmarked ? 'animate-pop' : ''}`} />
        {bookmarked ? 'Bookmarked' : 'Bookmark'}
      </button>

      <a
        href="#notes"
        onClick={(e) => {
          e.preventDefault();
          scrollToAnchor('notes');
          document.getElementById('notes-input')?.focus({ preventScroll: true });
        }}
        className={buttonClass({ variant: 'outline', size: 'sm' })}
      >
        <Icon name="pencil" className="size-4" />
        {hasNote ? 'Your notes' : 'Add notes'}
        {hasNote && <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />}
      </a>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
