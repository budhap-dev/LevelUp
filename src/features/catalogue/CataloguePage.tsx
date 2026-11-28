import { Link, useSearchParams } from 'react-router';
import { getGroup, groups, topics } from '@/lib/content';
import { LEVELS, type Level } from '@/lib/content/constants';
import type { TopicMeta } from '@/lib/content/schema';
import { LevelBadge, StatusBadge } from '@/components/Badge';
import { Icon } from '@/components/Icon';
import { groupIcon } from '@/components/groupIcons';
import { STATE_HUE, STATE_LABEL, StatusGlyph, StatusLabel } from '@/components/TopicStatusIcon';
import { Button } from '@/components/ui/Button';
import { cardClass, staggerIndex } from '@/components/ui/Card';
import { labelClass, segmentClass, segmentGroupClass, Select, Switch } from '@/components/ui/controls';
import { EmptyState } from '@/components/ui/EmptyState';
import { HUE } from '@/components/ui/hues';
import { IconTile } from '@/components/ui/IconTile';
import { SearchIllustration } from '@/components/ui/illustrations';
import { PageHeader } from '@/components/ui/PageHeader';
import { useProgress } from '@/lib/progress/react';
import { TOPIC_STATES, type ProgressData, type TopicState } from '@/lib/progress/types';

/** Filters live in the URL (?group=&level=&tag=&content=1) so views can be bookmarked and shared. */
interface Filters {
  group: string | null;
  level: Level | null;
  tag: string | null;
  contentOnly: boolean;
  state: TopicState | null;
}

const ALL_TAGS: { tag: string; count: number }[] = Object.entries(
  topics.reduce<Record<string, number>>((acc, t) => {
    for (const tag of t.tags) acc[tag] = (acc[tag] ?? 0) + 1;
    return acc;
  }, {}),
)
  .map(([tag, count]) => ({ tag, count }))
  .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

function readFilters(params: URLSearchParams): Filters {
  const group = params.get('group');
  const level = params.get('level');
  const tag = params.get('tag');
  return {
    group: group && getGroup(group) ? group : null,
    level: LEVELS.includes(level as Level) ? (level as Level) : null,
    tag: tag && ALL_TAGS.some((t) => t.tag === tag) ? tag : null,
    contentOnly: params.get('content') === '1',
    state: TOPIC_STATES.includes(params.get('status') as TopicState) ? (params.get('status') as TopicState) : null,
  };
}

const stateOf = (t: TopicMeta, progress: ProgressData['topics']): TopicState => progress[t.id]?.state ?? 'not-started';

const matches = (t: TopicMeta, f: Filters, progress: ProgressData['topics']) =>
  (!f.state || stateOf(t, progress) === f.state) &&
  (!f.group || t.group === f.group) &&
  (!f.level || t.level === f.level) &&
  (!f.tag || t.tags.includes(f.tag)) &&
  (!f.contentOnly || t.status !== 'stub');

/** One topic as a card: status, title, level and size. Reflows from 1 to 3 columns. */
function TopicCard({ t, state }: { t: TopicMeta; state: TopicState }) {
  const hue = HUE[STATE_HUE[state]];
  return (
    <Link to={`/topics/${t.id}`} className={cardClass(true, 'group flex h-full flex-col p-4 sm:p-5')}>
      <span className="flex items-start gap-3">
        <span className={`flex-1 font-display text-base font-bold ${t.status === 'stub' ? 'text-muted' : 'text-fg'}`}>
          {t.title}
          <StatusLabel state={state} />
        </span>
        <Icon name="arrowRight" className="mt-1 size-4 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-accent-ink" />
      </span>
      <span className="mt-3 flex flex-wrap items-center gap-1.5">
        <LevelBadge level={t.level} />
        <StatusBadge status={t.status} />
        {state !== 'not-started' && (
          <span aria-hidden="true" className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${hue.soft} ${hue.ink}`}>
            <StatusGlyph state={state} className="size-3.5" />
            {STATE_LABEL[state]}
          </span>
        )}
      </span>
      <span className="mt-auto flex items-center gap-4 pt-4 text-xs font-medium text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Icon name="clock" className="size-3.5" />
          {t.estimatedMinutes} min
        </span>
        {t.questionCount > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <Icon name="chat" className="size-3.5" />
            {t.questionCount} questions
          </span>
        )}
      </span>
    </Link>
  );
}

export function CataloguePage() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const progress = useProgress((d) => d.topics);
  const active = !!(filters.group || filters.level || filters.tag || filters.contentOnly || filters.state);

  const update = (patch: Partial<Record<'group' | 'level' | 'tag' | 'content' | 'status', string | null>>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const clear = () => setParams({}, { replace: true, preventScrollReset: true });

  const shown = topics.filter((t) => matches(t, filters, progress));
  const byGroup = groups.map((g) => ({ group: g, items: shown.filter((t) => t.group === g.id) })).filter((g) => g.items.length);
  const group = filters.group ? getGroup(filters.group)! : null;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={group ? group.title : 'All topics'}
        description={group ? group.description : 'Every topic in the knowledge base. Filter by level, group, tag or your own progress.'}
        icon={group ? groupIcon(group.id) : 'book'}
        hue="info"
        crumbs={group ? [{ label: 'All topics', to: '/topics' }, { label: group.title }] : undefined}
      />

      <div role="group" aria-label="Filters" className="rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[auto_repeat(3,minmax(0,1fr))] lg:items-end">
          <fieldset className="sm:col-span-2 lg:col-span-1">
            <legend className={labelClass}>Level</legend>
            <div className={segmentGroupClass}>
              {[null, ...LEVELS].map((level) => (
                <label key={level ?? 'all'} className={segmentClass}>
                  <input type="radio" name="level" className="sr-only" checked={filters.level === level} onChange={() => update({ level })} />
                  {level ?? 'All'}
                </label>
              ))}
            </div>
          </fieldset>

          <Select label="Group" value={filters.group ?? ''} onChange={(e) => update({ group: e.target.value || null })}>
            <option value="">All groups</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </Select>

          <Select label="Tag" value={filters.tag ?? ''} onChange={(e) => update({ tag: e.target.value || null })}>
            <option value="">All tags</option>
            {ALL_TAGS.map(({ tag, count }) => (
              <option key={tag} value={tag}>
                #{tag} ({count})
              </option>
            ))}
          </Select>

          <Select label="Your status" value={filters.state ?? ''} onChange={(e) => update({ status: e.target.value || null })}>
            <option value="">Any status</option>
            {TOPIC_STATES.map((s) => (
              <option key={s} value={s}>
                {STATE_LABEL[s]}
              </option>
            ))}
          </Select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <Switch checked={filters.contentOnly} onChange={(on) => update({ content: on ? '1' : null })}>
            With content only
          </Switch>
          <div className="flex items-center gap-3">
            <p className="text-sm text-muted" role="status" aria-live="polite">
              <span className="font-semibold text-fg">{shown.length}</span> of {topics.length} topics
              {filters.tag && (
                <>
                  {' '}tagged <span className="font-semibold text-fg">#{filters.tag}</span>
                </>
              )}
            </p>
            {active && (
              <Button variant="ghost" size="sm" onClick={clear} leading={<Icon name="x" className="size-4" />}>
                Clear filters
              </Button>
            )}
          </div>
        </div>
      </div>

      {byGroup.length === 0 ? (
        <EmptyState
          className="mt-8"
          illustration={<SearchIllustration />}
          title="No topics match these filters."
          action={
            <Button variant="secondary" onClick={clear}>
              Clear all filters
            </Button>
          }
        >
          Try a different level or tag, or clear the filters to see all {topics.length} topics.
        </EmptyState>
      ) : (
        byGroup.map(({ group: g, items }) => (
          <section key={g.id} aria-labelledby={`g-${g.id}`} className="mt-10 animate-page-in">
            <h2 id={`g-${g.id}`} className="flex items-center gap-3 text-xl font-bold text-fg">
              <IconTile name={groupIcon(g.id)} hue="info" size="sm" />
              {g.title}
              <span aria-hidden="true" className="rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold text-muted tabular-nums">
                {items.length}
              </span>
            </h2>
            <ul className="stagger mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
              {items.map((t, i) => (
                <li key={t.id} style={staggerIndex(i)}>
                  <TopicCard t={t} state={stateOf(t, progress)} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
