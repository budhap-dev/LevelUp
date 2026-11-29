import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { Link, NavLink, useLocation, useParams } from 'react-router';
import { getTopicMeta, glossaryCount, groups, topicsInGroup } from '@/lib/content';
import { useProgress } from '@/lib/progress/react';
import { useDueCounts } from '@/lib/srs/useDueCounts';
import { Icon } from '@/components/Icon';
import { groupIcon } from '@/components/groupIcons';
import { ProgressBar } from '@/components/ProgressBar';
import { StatusGlyph, StatusLabel, STATE_LABEL } from '@/components/TopicStatusIcon';
import { HUE } from '@/components/ui/hues';
import { NAV, type NavItem } from './navItems';

/** Pill on the bar: soft fill on hover, accent fill when active, and an accent underline on the bar's bottom edge. */
const pillClass = (active: boolean) =>
  `group/top relative flex h-9 items-center gap-2 rounded-full px-3 text-sm whitespace-nowrap transition-[background-color,color,scale] duration-200 ease-(--ease-out-soft) active:scale-[0.97] ${
    active ? 'bg-accent-soft font-semibold text-accent-ink' : 'font-medium text-fg-soft hover:bg-subtle hover:text-fg'
  }`;

function Underline({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute inset-x-3 -bottom-1.5 h-0.5 rounded-full bg-accent transition-[scale,opacity] duration-300 ease-(--ease-out-expo) ${
        active ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
      }`}
    />
  );
}

function DueBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <>
      {' '}
      <span key={count} className="animate-pop rounded-full bg-warning-soft px-1.5 py-px text-xs font-bold text-warning-ink tabular-nums">
        {count} <span className="sr-only">due</span>
      </span>
    </>
  );
}

function TopLink({ item, label = item.label, badge = 0, className = '' }: { item: NavItem; label?: string; badge?: number; className?: string }) {
  return (
    <li className={`flex h-full items-center ${className}`}>
      <NavLink to={item.to} end={item.end} className={({ isActive }) => pillClass(isActive)}>
        {({ isActive }) => (
          <>
            <Icon name={item.icon} className={`size-4 shrink-0 ${isActive ? '' : HUE[item.hue].icon}`} />
            <span>{label}</span>
            <DueBadge count={badge} />
            <Underline active={isActive} />
          </>
        )}
      </NavLink>
    </li>
  );
}

/**
 * Arrow keys inside a dropdown. Each `[data-menu-col]` is a column: Up/Down/Home/End move within it, Left/Right jump to
 * the neighbouring column (to its selected item, if it has one). Tab still works as normal.
 */
function onPanelKeyDown(e: KeyboardEvent<HTMLElement>) {
  const keys = ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
  if (!keys.includes(e.key)) return;
  const active = document.activeElement as HTMLElement | null;
  const cols = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-menu-col]')];
  const col = cols.findIndex((c) => !!active && c.contains(active));
  if (col < 0 || !active) return;
  const items = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
  e.preventDefault();

  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const next = cols[col + (e.key === 'ArrowRight' ? 1 : -1)];
    if (next) (next.querySelector<HTMLElement>('[aria-pressed="true"]') ?? items(next)[0])?.focus();
    return;
  }
  const list = items(cols[col]!);
  const i = list.indexOf(active);
  const n = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
  list[n]?.focus();
}

/**
 * A disclosure dropdown (button + panel of links), the recommended pattern for site navigation. Closes on Escape,
 * on a click outside, when focus leaves, and after choosing a link.
 */
function useDropdown(rootRef: RefObject<HTMLElement | null>) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const focusFirst = useRef(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return;
    if (focusFirst.current) {
      focusFirst.current = false;
      const panel = panelRef.current;
      (panel?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? panel?.querySelector<HTMLElement>('a[href], button'))?.focus();
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open, rootRef]);

  return {
    open,
    triggerRef,
    panelRef,
    toggle: () => setOpen((o) => !o),
    onTriggerKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      focusFirst.current = true;
      setOpen(true);
    },
    /** Close when keyboard focus moves outside the dropdown. (A click outside is handled by the pointer listener; a
     * click on empty space inside the panel blurs to nothing and must not close it.) */
    onBlur: (e: FocusEvent) => {
      const next = e.relatedTarget as Node | null;
      if (next && !rootRef.current?.contains(next)) setOpen(false);
    },
    /** Close after picking a link, even one to the page already open. */
    onPanelClick: (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('a')) setOpen(false);
    },
  };
}

function Trigger({
  label,
  icon,
  active,
  open,
  panelId,
  dd,
  badge,
}: {
  label: string;
  icon: NavItem['icon'];
  active: boolean;
  open: boolean;
  panelId: string;
  dd: ReturnType<typeof useDropdown>;
  badge?: ReactNode;
}) {
  return (
    <button
      ref={dd.triggerRef}
      type="button"
      aria-expanded={open}
      aria-controls={panelId}
      onClick={dd.toggle}
      onKeyDown={dd.onTriggerKeyDown}
      className={`${pillClass(active)} ${open && !active ? 'bg-subtle text-fg' : ''}`}
    >
      <Icon name={icon} className={`size-4 shrink-0 ${active ? '' : HUE.info.icon}`} />
      <span>{label}</span>
      {badge}
      <Icon name="chevronDown" className={`size-3.5 text-muted transition-transform duration-300 ease-(--ease-out-expo) ${open ? 'rotate-180' : ''}`} />
      <Underline active={active} />
    </button>
  );
}

const panelClass = 'absolute top-full z-50 mt-2 animate-pop-in rounded-2xl border border-line bg-surface shadow-lg';

/** Topics: groups down the left, the hovered or chosen group's topics on the right. */
function TopicsMenu() {
  const rootRef = useRef<HTMLLIElement>(null);
  const dd = useDropdown(rootRef);
  const panelId = useId();
  const { pathname } = useLocation();
  const { topicId } = useParams();
  const progress = useProgress((d) => d.topics);
  const currentGroup = topicId ? getTopicMeta(topicId)?.group : undefined;
  const [groupId, setGroupId] = useState(currentGroup ?? groups[0]!.id);
  const hoverTimer = useRef<number | undefined>(undefined);

  // Each time it opens, start on the group of the topic being read.
  useEffect(() => {
    if (dd.open && currentGroup) setGroupId(currentGroup);
  }, [dd.open, currentGroup]);
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  const group = groups.find((g) => g.id === groupId) ?? groups[0]!;
  const topics = topicsInGroup(group.id);
  const learnedIn = (id: string) => topicsInGroup(id).filter((t) => progress[t.id]?.state === 'learned').length;
  const learned = learnedIn(group.id);

  // A short delay on hover, so moving the pointer diagonally to a topic doesn't switch groups on the way.
  const hoverGroup = (id: string) => {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setGroupId(id), 120);
  };

  return (
    <li ref={rootRef} className="flex h-full items-center" onBlur={dd.onBlur}>
      <Trigger label="Topics" icon={NAV.topics.icon} active={pathname.startsWith('/topics')} open={dd.open} panelId={panelId} dd={dd} />
      {dd.open && (
        <div
          ref={dd.panelRef}
          id={panelId}
          onKeyDown={onPanelKeyDown}
          onClick={dd.onPanelClick}
          // Positioned against the whole bar (its <li> isn't `relative`), so the wide panel lines up with the page edge.
          className={`${panelClass} left-5 flex max-h-[calc(100dvh-var(--header-h)-2rem)] w-[min(56rem,calc(100vw-2.5rem))] origin-top-left overflow-hidden`}
        >
          <ul data-menu-col aria-label="Topic groups" className="w-64 shrink-0 space-y-0.5 overflow-y-auto border-r border-line bg-canvas p-2">
            {groups.map((g) => {
              const active = g.id === group.id;
              const count = topicsInGroup(g.id).length;
              const done = learnedIn(g.id);
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGroupId(g.id)}
                    onFocus={() => setGroupId(g.id)}
                    onPointerEnter={() => hoverGroup(g.id)}
                    onPointerLeave={() => window.clearTimeout(hoverTimer.current)}
                    className={`flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-sm transition-[background-color,color,box-shadow] duration-200 ${
                      active ? 'bg-surface font-semibold text-fg shadow-sm' : 'font-medium text-fg-soft hover:bg-subtle hover:text-fg'
                    }`}
                  >
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${active ? `${HUE.accent.soft} ${HUE.accent.icon}` : `${HUE.neutral.soft} ${HUE.neutral.icon}`}`}
                    >
                      <Icon name={groupIcon(g.id)} className="size-4" />
                    </span>
                    <span className="flex-1 truncate">{g.title}</span>
                    <span aria-hidden="true" className="text-xs font-normal text-muted tabular-nums">
                      {done > 0 ? `${done}/${count}` : count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div data-menu-col className="flex min-w-0 flex-1 flex-col overflow-y-auto p-5">
            <div key={group.id} className="animate-page-in">
              <div className="flex items-start gap-3">
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${HUE.info.soft} ${HUE.info.icon}`}>
                  <Icon name={groupIcon(group.id)} className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-base font-bold text-fg">{group.title}</h2>
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted">{group.description}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex-1">
                  <ProgressBar value={learned} max={topics.length} label={`${group.title}: ${learned} of ${topics.length} learned`} hue="success" />
                </div>
                <span className="text-xs font-medium text-muted tabular-nums">
                  {learned} of {topics.length} learned
                </span>
              </div>

              <ul className="mt-4 gap-x-3 sm:columns-2">
                {topics.map((t) => {
                  const state = progress[t.id]?.state;
                  return (
                    <li key={t.id} className="break-inside-avoid">
                      <NavLink
                        to={`/topics/${t.id}`}
                        className={({ isActive }) =>
                          `flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors duration-200 ${
                            isActive ? 'bg-accent-soft font-semibold text-accent-ink' : 'text-fg-soft hover:bg-subtle hover:text-fg'
                          }`
                        }
                      >
                        <span title={STATE_LABEL[state ?? 'not-started']} className="flex shrink-0">
                          <StatusGlyph state={state} placeholder className="size-3.5" />
                        </span>
                        <span className={`flex-1 truncate ${t.status === 'stub' ? 'text-muted' : ''}`}>
                          {t.title}
                          <StatusLabel state={state} />
                        </span>
                        <span aria-hidden="true" className="shrink-0 text-xs text-muted tabular-nums">
                          {t.estimatedMinutes}m
                        </span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-3">
              <Link to={NAV.topics.to} className="flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-soft">
                Browse all topics
                <Icon name="arrowRight" className="size-4" />
              </Link>
              <Link
                to={NAV.paths.to}
                className="flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-fg-soft transition-colors hover:bg-subtle hover:text-fg"
              >
                <Icon name={NAV.paths.icon} className={`size-4 ${HUE.info.icon}`} />
                Learning paths
              </Link>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

const LIBRARY: { item: NavItem; blurb: string }[] = [
  { item: NAV.glossary, blurb: glossaryCount ? `${glossaryCount} terms, explained` : 'Key terms, explained' },
  { item: NAV.bookmarks, blurb: 'Topics and questions you saved' },
  { item: NAV.notes, blurb: 'Your own notes' },
  { item: NAV.summary, blurb: 'What every topic covers' },
];

function LibraryMenu() {
  const rootRef = useRef<HTMLLIElement>(null);
  const dd = useDropdown(rootRef);
  const panelId = useId();
  const { pathname } = useLocation();
  const active = LIBRARY.some(({ item }) => pathname.startsWith(item.to));

  return (
    <li ref={rootRef} className="relative flex h-full items-center" onBlur={dd.onBlur}>
      <Trigger label="Library" icon="glossary" active={active} open={dd.open} panelId={panelId} dd={dd} />
      {dd.open && (
        <div ref={dd.panelRef} id={panelId} onKeyDown={onPanelKeyDown} onClick={dd.onPanelClick} className={`${panelClass} left-0 w-80 origin-top-left p-2`}>
          <ul data-menu-col className="space-y-0.5">
            {LIBRARY.map(({ item, blurb }) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    `group/link flex items-center gap-3 rounded-xl p-2 transition-colors duration-200 ${isActive ? 'bg-accent-soft' : 'hover:bg-subtle'}`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`flex size-9 shrink-0 items-center justify-center rounded-lg transition-[scale] duration-200 ease-(--ease-out-soft) group-hover/link:scale-110 ${HUE[item.hue].soft} ${HUE[item.hue].icon}`}
                      >
                        <Icon name={item.icon} className="size-4.5" />
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-sm ${isActive ? 'font-semibold text-accent-ink' : 'font-medium text-fg'}`}>{item.label}</span>
                        <span className="block truncate text-xs text-muted">{blurb}</span>
                      </span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/** Desktop navigation as a bar under the header: the alternative to the sidebar, chosen in the header or Settings. */
export function TopNav() {
  const due = useDueCounts();
  return (
    <nav aria-label="Main" className="border-b border-line bg-surface">
      <ul className="relative flex h-12 items-center gap-1 px-3 sm:px-5">
        <TopLink item={NAV.dashboard} />
        <TopicsMenu />
        <TopLink item={NAV.paths} label="Paths" />
        <TopLink item={NAV.interview} label="Interview" badge={due.questions} />
        <TopLink item={NAV.flashcards} badge={due.flashcards} />
        <TopLink item={NAV.challenges} label="Challenges" />
        <LibraryMenu />
        <TopLink item={NAV.settings} className="ml-auto" />
      </ul>
    </nav>
  );
}
