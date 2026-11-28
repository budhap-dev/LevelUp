import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';
import { Link, Outlet, ScrollRestoration, useLocation, useNavigation } from 'react-router';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { ToastProvider } from '@/components/ui/Toast';
import { buttonClass } from '@/components/ui/Button';
import { ThemePicker } from '@/components/ThemePicker';
import { CommandPalette } from '@/features/search/CommandPalette';
import { SearchButton } from '@/features/search/SearchButton';
import { ThemeProvider } from '@/lib/theme';
import { ProgressProvider } from '@/lib/progress/react';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { useNavLayout } from '@/lib/navLayout';
import { OfflineBadge, PwaProvider, PwaToasts } from './PwaStatus';
import { Sidebar } from './Sidebar';
import { BottomTabs } from './BottomTabs';
import { NavLayoutToggle } from './NavLayoutToggle';
import { TopNav } from './TopNav';

/** Thin accent bar while a route (e.g. a topic chunk) is loading. */
function NavigationProgress() {
  const navigation = useNavigation();
  const busy = navigation.state !== 'idle';
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden transition-opacity duration-300 ${busy ? 'opacity-100' : 'opacity-0'}`}
    >
      <div className="h-full w-full origin-left animate-progress bg-accent" />
    </div>
  );
}

export function Layout() {
  return (
    <ThemeProvider>
      <ProgressProvider>
        <PwaProvider>
          <ToastProvider>
            <Shell />
          </ToastProvider>
        </PwaProvider>
      </ProgressProvider>
    </ThemeProvider>
  );
}

function Shell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);
  const location = useLocation();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const drawerRef = useRef<HTMLElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerOpen = menuOpen && !isDesktop;
  const layout = useNavLayout();
  // The top bar replaces the sidebar on desktop only; below 1024 px the drawer and bottom tabs stay.
  const topNav = isDesktop && layout === 'top';
  const [searchOpen, setSearchOpen] = useState(false);

  // Mirrors the setting onto <html> (also when another tab changes it) so --header-h matches.
  useEffect(() => {
    document.documentElement.dataset.nav = layout;
  }, [layout]);

  // Global shortcuts: Ctrl/Cmd+K toggles search; "/" opens it when not typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      } else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const openMenu = () => {
    setOpenCount((c) => c + 1);
    setMenuOpen(true);
  };
  const closeMenu = useCallback((returnFocus = false) => {
    setMenuOpen(false);
    if (returnFocus) menuButtonRef.current?.focus();
  }, []);

  // Close on navigation and when resizing up to desktop.
  useEffect(() => setMenuOpen(false), [location.pathname, location.search]);
  useEffect(() => {
    if (isDesktop) setMenuOpen(false);
  }, [isDesktop]);

  // While the drawer is open: lock page scroll, close on Escape, move focus into the drawer.
  useEffect(() => {
    if (!drawerOpen) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeMenu(true);
    window.addEventListener('keydown', onKey);
    drawerRef.current?.querySelector<HTMLElement>('a, button')?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen, closeMenu]);

  // Swipe left on the drawer to close it; the drawer follows the finger.
  const drag = useRef<{ x: number; y: number; dx: number; axis: 'x' | 'y' | null } | null>(null);
  const onTouchStart = (e: TouchEvent) => {
    if (!drawerOpen) return;
    const t = e.touches[0]!;
    drag.current = { x: t.clientX, y: t.clientY, dx: 0, axis: null };
  };
  const onTouchMove = (e: TouchEvent) => {
    const d = drag.current;
    const drawer = drawerRef.current;
    if (!d || !drawer) return;
    const t = e.touches[0]!;
    const dx = t.clientX - d.x;
    const dy = t.clientY - d.y;
    if (!d.axis && Math.hypot(dx, dy) > 8) d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (d.axis !== 'x') return;
    d.dx = Math.min(0, dx);
    drawer.style.transition = 'none';
    drawer.style.transform = `translateX(${d.dx}px)`;
    if (scrimRef.current) scrimRef.current.style.opacity = String(0.5 * (1 + d.dx / drawer.offsetWidth));
  };
  const onTouchEnd = () => {
    const d = drag.current;
    const drawer = drawerRef.current;
    drag.current = null;
    if (!d || !drawer) return;
    drawer.style.transition = '';
    drawer.style.transform = '';
    if (scrimRef.current) scrimRef.current.style.opacity = '';
    if (d.axis === 'x' && d.dx < -drawer.offsetWidth * 0.3) closeMenu();
  };

  return (
    <div className="min-h-dvh bg-canvas text-fg">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
      >
        Skip to content
      </a>

      {/* Header and (in the top layout) the navigation bar stick together; the loading bar runs along their bottom. */}
      <div className="sticky top-0 z-40">
        <header className={`flex h-16 items-center gap-2 bg-surface px-3 sm:px-5 ${topNav ? '' : 'border-b border-line'}`}>
          <Link to="/" className="logo-link rounded-lg p-1" aria-label="LevelUp Engineer — home">
            <Logo />
          </Link>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <OfflineBadge />
            <SearchButton onClick={() => setSearchOpen(true)} />
            <Link to="/notes?new=1" aria-label="New note" title="New note" className={buttonClass({ variant: 'ghost', size: 'md', className: 'max-sm:w-11 max-sm:px-0' })}>
              <Icon name="pencil" className="size-5 shrink-0 sm:size-4" />
              <span className="hidden sm:inline">Note</span>
            </Link>
            <NavLayoutToggle />
            <ThemePicker />
          </div>
        </header>
        {topNav && <TopNav />}
        <NavigationProgress />
      </div>

      <div className="flex">
        {!topNav && (
          <>
            {/* Scrim: solid colour faded in behind the drawer (mobile only). */}
            <div
              ref={scrimRef}
              aria-hidden="true"
              onClick={() => closeMenu()}
              className={`fixed inset-x-0 top-16 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-30 bg-scrim transition-opacity duration-300 lg:hidden ${
                drawerOpen ? 'opacity-50' : 'pointer-events-none opacity-0'
              }`}
            />
            <aside
              id="sidebar"
              ref={drawerRef}
              aria-label="Site navigation"
              // Off-screen on mobile when closed: keep it out of the tab order and accessibility tree.
              inert={!isDesktop && !menuOpen}
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEnd}
              onTouchCancel={onTouchEnd}
              className={`fixed top-16 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] left-0 z-30 w-[min(20rem,85vw)] shrink-0 overflow-y-auto overscroll-contain border-r border-line bg-surface transition-transform duration-[400ms] ease-(--ease-drawer) lg:sticky lg:h-[calc(100dvh-4rem)] lg:w-72 lg:translate-x-0 lg:transition-none ${
                drawerOpen ? 'translate-x-0' : '-translate-x-full'
              }`}
            >
              <Sidebar animateKey={isDesktop ? 0 : openCount} />
            </aside>
          </>
        )}

        <main
          id="main"
          tabIndex={-1}
          inert={drawerOpen}
          className="min-w-0 flex-1 px-4 pt-6 pb-[calc(var(--tabbar-h)+4rem+env(safe-area-inset-bottom))] focus:outline-none sm:px-8 sm:pt-10 lg:px-12"
        >
          {/* Re-keyed per route so each page animates in. */}
          <div key={location.pathname} className="animate-page-in">
            <Outlet />
          </div>
        </main>
      </div>
      {!isDesktop && <BottomTabs ref={menuButtonRef} menuOpen={drawerOpen} onMenu={() => (menuOpen ? closeMenu() : openMenu())} />}
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <PwaToasts />
      <ScrollRestoration
        // Every fresh page load gets the history key "default"; keying that entry by URL stops one page's
        // scroll position leaking into the next full page load, while a reload still restores its place.
        getKey={(location) => (location.key === 'default' ? `default:${location.pathname}${location.search}` : location.key)}
      />
    </div>
  );
}
