import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { getGroup, getTopicMeta, glossaryCount, groups } from '@/lib/content';
import { loadGlossary } from '@/lib/content/glossary';
import type { GlossaryEntry } from '@/lib/content/schema';
import { Badge } from '@/components/Badge';
import { InlineCode } from '@/components/InlineCode';
import { Icon } from '@/components/Icon';
import { Button } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/controls';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchIllustration } from '@/components/ui/illustrations';
import { PageHeader } from '@/components/ui/PageHeader';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { NAV } from '@/app/navItems';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const letterOf = (term: string) => {
  const c = term[0]!.toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
};

function Entry({ entry }: { entry: GlossaryEntry }) {
  return (
    <article id={entry.id} className="scroll-mt-24 rounded-2xl border border-line bg-surface p-5 shadow-xs sm:scroll-mt-[calc(var(--header-h)+11rem)] sm:p-6">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-lg font-bold text-fg">
          <a href={`#${entry.id}`} className="hover:text-accent-ink">
            {entry.term}
          </a>
        </h3>
        {entry.aka.length > 0 && <span className="text-sm text-muted">also: {entry.aka.join(', ')}</span>}
        <span className="ml-auto">
          <Badge tone="info">{getGroup(entry.group)?.shortTitle ?? entry.group}</Badge>
        </span>
      </header>
      <p className="mt-2 text-fg-soft">
        <InlineCode text={entry.definition} />
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <h4 className="text-xs font-semibold tracking-wide text-muted uppercase">Key details</h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg-soft marker:text-muted">
            {entry.details.map((d) => (
              <li key={d}>
                <InlineCode text={d} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-semibold tracking-wide text-muted uppercase">Use cases</h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg-soft marker:text-muted">
            {entry.useCases.map((u) => (
              <li key={u}>
                <InlineCode text={u} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      {entry.related.length > 0 && (
        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Learn more:</span>
          {entry.related.map((id) => (
            <Link
              key={id}
              to={`/topics/${id}`}
              className="inline-flex min-h-8 items-center rounded-lg bg-info-soft px-2.5 font-medium text-info-ink transition-transform duration-200 hover:-translate-y-0.5 hover:underline"
            >
              {getTopicMeta(id)?.title ?? id}
            </Link>
          ))}
        </p>
      )}
    </article>
  );
}

export function GlossaryPage() {
  const [entries, setEntries] = useState<GlossaryEntry[] | null>(null);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const { hash } = useLocation();

  useEffect(() => {
    let live = true;
    void loadGlossary().then((e) => live && setEntries(e));
    return () => {
      live = false;
    };
  }, []);

  // Deep links (/glossary#term) from search: scroll once the entries have rendered, and flash the target.
  useEffect(() => {
    if (!entries || !hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!el) return;
    el.scrollIntoView({ block: 'start' });
    el.classList.remove('flash-target');
    void el.offsetWidth; // restart the animation
    el.classList.add('flash-target');
  }, [entries, hash]);

  const filtered = useMemo(() => {
    if (!entries) return [];
    const q = query.trim().toLowerCase();
    return entries.filter(
      (e) =>
        (!group || e.group === group) &&
        (!q || [e.term, ...e.aka, e.definition, ...e.details, ...e.useCases].some((s) => s.toLowerCase().includes(q))),
    );
  }, [entries, query, group]);

  const byLetter = useMemo(() => {
    const map = new Map<string, GlossaryEntry[]>();
    for (const e of filtered) map.set(letterOf(e.term), [...(map.get(letterOf(e.term)) ?? []), e]);
    return map;
  }, [filtered]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Glossary"
        icon={NAV.glossary.icon}
        hue={NAV.glossary.hue}
        className="mb-6"
        description={`${glossaryCount} key terms across every module — what each one means, the details that matter in practice and in interviews, and where you'd use it.`}
      />

      <div className="z-10 -mx-4 border-b border-line bg-canvas px-4 py-3 sm:sticky sm:top-(--header-h) sm:mx-0 sm:rounded-2xl sm:border sm:bg-surface sm:px-4 sm:shadow-sm">
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Filter terms</span>
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter terms…" className={`${inputClass} pl-10`} />
          </label>
          <label className="relative">
            <span className="sr-only">Module</span>
            <select value={group} onChange={(e) => setGroup(e.target.value)} className={`${inputClass} w-auto cursor-pointer appearance-none pr-10`}>
              <option value="">All modules</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
            <Icon name="chevronDown" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" />
          </label>
        </div>
        <nav aria-label="Jump to letter" className="mt-2 flex flex-wrap gap-0.5">
          {LETTERS.map((l) =>
            byLetter.has(l) ? (
              <a
                key={l}
                href={`#letter-${l}`}
                className="flex size-8 items-center justify-center rounded-lg text-sm font-semibold text-fg-soft transition-colors hover:bg-accent-soft hover:text-accent-ink"
              >
                {l}
              </a>
            ) : (
              <span key={l} aria-hidden="true" className="flex size-8 items-center justify-center text-sm text-line">
                {l}
              </span>
            ),
          )}
        </nav>
      </div>

      {!entries ? (
        <div className="mt-6">
          <ListSkeleton />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          className="mt-6"
          illustration={<SearchIllustration />}
          title="No terms match"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery('');
                setGroup('');
              }}
            >
              Clear the filter
            </Button>
          }
        >
          Nothing matches “{query || 'that module'}”. Try a shorter word, an abbreviation such as “CAP”, or all modules.
        </EmptyState>
      ) : (
        <div className="mt-6 space-y-10">
          {[...byLetter.entries()].map(([letter, list]) => (
            <section key={letter} aria-labelledby={`letter-${letter}`}>
              <h2 id={`letter-${letter}`} className="flex size-11 scroll-mt-24 items-center justify-center rounded-xl bg-accent text-xl font-extrabold text-on-accent sm:scroll-mt-[calc(var(--header-h)+10rem)]">
                {letter}
              </h2>
              <div className="mt-3 space-y-4">
                {list.map((e) => (
                  <Entry key={e.id} entry={e} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
