import { useMemo } from 'react';
import { Link } from 'react-router';
import { getTopicMeta } from '@/lib/content';
import { SECTIONS } from '@/lib/content/constants';
import { useProgress, useProgressController } from '@/lib/progress/react';
import type { Bookmark } from '@/lib/progress/types';
import { BookmarkIcon } from '@/features/topic/TopicToolbar';
import { Badge } from '@/components/Badge';
import { Icon } from '@/components/Icon';
import { ButtonLink } from '@/components/ui/Button';
import { staggerIndex } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { BookmarksIllustration } from '@/components/ui/illustrations';
import { PageHeader } from '@/components/ui/PageHeader';
import { NAV } from '@/app/navItems';

const kindOf = (b: Bookmark) => (!b.anchor ? 'Topic' : b.anchor.startsWith('q-') ? 'Question' : 'Section');
const href = (b: Bookmark) => `/topics/${b.topicId}${b.anchor ? `#${b.anchor}` : ''}`;
const sectionTitle = (anchor: string) => SECTIONS.find((s) => s.id === anchor)?.heading;

export function BookmarksPage() {
  const bookmarks = useProgress((d) => d.bookmarks);
  const progress = useProgressController();

  // Group by topic; topics ordered by their most recent bookmark.
  const groups = useMemo(() => {
    const byTopic = new Map<string, Bookmark[]>();
    for (const b of Object.values(bookmarks).sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      byTopic.set(b.topicId, [...(byTopic.get(b.topicId) ?? []), b]);
    }
    return [...byTopic.entries()].map(([topicId, items]) => ({
      topicId,
      title: getTopicMeta(topicId)?.title,
      topicBookmark: items.find((b) => !b.anchor),
      items: items.filter((b) => b.anchor),
    }));
  }, [bookmarks]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Bookmarks"
        icon={NAV.bookmarks.icon}
        hue={NAV.bookmarks.hue}
        description="Topics and interview questions you've saved. Bookmark a question from its expanded answer."
      />

      {groups.length === 0 ? (
        <EmptyState
          illustration={<BookmarksIllustration />}
          title="No bookmarks yet"
          action={
            <ButtonLink to="/topics?content=1" trailing={<Icon name="arrowRight" className="size-4" />}>
              Browse topics
            </ButtonLink>
          }
        >
          Use the Bookmark button on a topic, or the bookmark icon inside any interview answer. Everything you save shows up here.
        </EmptyState>
      ) : (
        <div className="stagger space-y-4">
          {groups.map((g, i) => (
            <section
              key={g.topicId}
              aria-labelledby={`bm-${g.topicId}`}
              style={staggerIndex(i)}
              className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm"
            >
              <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
                <h2 id={`bm-${g.topicId}`} className="flex-1 text-base font-bold text-fg">
                  {g.title ? (
                    <Link to={`/topics/${g.topicId}`} className="hover:text-accent-ink">
                      {g.title}
                    </Link>
                  ) : (
                    <span>
                      {g.topicBookmark?.label ?? g.topicId} <span className="text-sm font-normal text-muted">(no longer available)</span>
                    </span>
                  )}
                </h2>
                {g.topicBookmark && (
                  <button
                    type="button"
                    onClick={() => progress.removeBookmark(g.topicBookmark!.id)}
                    aria-label={`Remove bookmark for ${g.title ?? g.topicBookmark.label}`}
                    title="Remove topic bookmark"
                    className="flex size-10 items-center justify-center rounded-lg bg-special-soft text-special-ink transition-[transform,background-color] duration-200 hover:scale-105 active:scale-95"
                  >
                    <BookmarkIcon filled className="size-4.5" />
                  </button>
                )}
              </div>
              {g.items.length > 0 && (
                <ul className="divide-y divide-line">
                  {g.items.map((b) => (
                    <li key={b.id} className="flex items-center gap-3 px-4 py-2 sm:px-5">
                      <span className="w-20 shrink-0">
                        <Badge tone={kindOf(b) === 'Question' ? 'warning' : 'info'}>{kindOf(b)}</Badge>
                      </span>
                      <Link to={href(b)} className="flex-1 py-1.5 text-sm font-medium text-fg-soft transition-colors hover:text-accent-ink">
                        {kindOf(b) === 'Section' ? (sectionTitle(b.anchor!) ?? b.label) : b.label}
                      </Link>
                      <button
                        type="button"
                        onClick={() => progress.removeBookmark(b.id)}
                        aria-label={`Remove bookmark: ${b.label}`}
                        className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger-ink"
                      >
                        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="currentColor">
                          <path d="M6.3 5.3a1 1 0 0 1 1.4 0L10 7.6l2.3-2.3a1 1 0 1 1 1.4 1.4L11.4 9l2.3 2.3a1 1 0 0 1-1.4 1.4L10 10.4l-2.3 2.3a1 1 0 0 1-1.4-1.4L8.6 9 6.3 6.7a1 1 0 0 1 0-1.4z" />
                        </svg>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
