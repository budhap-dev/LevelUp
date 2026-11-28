import { forwardRef } from 'react';
import { NavLink } from 'react-router';
import { Icon, type IconName } from '@/components/Icon';
import { HUE, type Hue } from '@/components/ui/hues';
import { useDueCounts } from '@/lib/srs/useDueCounts';
import { NAV } from './navItems';

const TABS: { to: string; label: string; icon: IconName; hue: Hue; end?: boolean; due?: 'questions' | 'flashcards' }[] = [
  { ...NAV.dashboard, label: 'Home', icon: 'home' },
  { ...NAV.topics, label: 'Topics' },
  { ...NAV.interview, label: 'Interview', due: 'questions' },
  { ...NAV.flashcards, label: 'Flashcards', due: 'flashcards' },
];

const tabClass = 'group/tab relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.6875rem] font-semibold transition-colors duration-150';

/** The pill behind the active tab's icon. It scales in, so the move between tabs reads as motion. */
function TabIcon({ name, hue, active, badge }: { name: IconName; hue: Hue; active: boolean; badge?: number }) {
  return (
    <span
      className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-[background-color,scale] duration-200 ease-(--ease-out-soft) group-active/tab:scale-90 ${
        active ? `${HUE[hue].soft} ${HUE[hue].icon}` : 'text-muted'
      }`}
    >
      <Icon name={name} className="size-5" />
      {!!badge && (
        <span
          key={badge}
          aria-hidden="true"
          className="absolute -top-1 right-1 min-w-5 animate-pop rounded-full bg-warning-soft px-1 text-center text-[0.625rem] leading-4 font-bold text-warning-ink ring-2 ring-surface tabular-nums"
        >
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </span>
  );
}

/**
 * Mobile and tablet navigation (below 1024 px): four destinations plus More, which opens the full menu drawer.
 * Due counts show as badges on the practice tabs.
 */
export const BottomTabs = forwardRef<HTMLButtonElement, { menuOpen: boolean; onMenu: () => void }>(function BottomTabs({ menuOpen, onMenu }, moreRef) {
  const due = useDueCounts();
  return (
    <nav
      aria-label="Quick"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] shadow-lg lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl items-stretch gap-1">
        {TABS.map((t) => {
          const count = t.due ? due[t.due] : 0;
          return (
            <li key={t.to} className="flex flex-1">
              <NavLink to={t.to} end={t.end} className={({ isActive }) => `${tabClass} ${isActive ? 'text-fg' : 'text-muted hover:text-fg'}`}>
                {({ isActive }) => (
                  <>
                    <TabIcon name={t.icon} hue={t.hue} active={isActive} badge={count} />
                    <span>
                      {t.label}
                      {count > 0 && <span className="sr-only">, {count} due</span>}
                    </span>
                  </>
                )}
              </NavLink>
            </li>
          );
        })}
        <li className="flex flex-1">
          <button
            ref={moreRef}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="sidebar"
            onClick={onMenu}
            className={`${tabClass} ${menuOpen ? 'text-fg' : 'text-muted hover:text-fg'}`}
          >
            <TabIcon name={menuOpen ? 'x' : 'menu'} hue="accent" active={menuOpen} />
            <span>More</span>
          </button>
        </li>
      </ul>
    </nav>
  );
});
