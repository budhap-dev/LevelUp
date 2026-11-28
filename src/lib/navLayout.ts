import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

/** Desktop navigation style: the left sidebar, or a bar under the header. Phones always use the bottom tabs. */
export type NavLayout = 'side' | 'top';

export const NAV_LAYOUT_KEY = 'levelup:nav-layout';

const listeners = new Set<() => void>();
/** Used when storage is unavailable (private mode), so the switch still works for this visit. */
let memory: NavLayout = 'side';

function read(): NavLayout {
  try {
    const stored = localStorage.getItem(NAV_LAYOUT_KEY);
    return stored === 'top' || stored === 'side' ? stored : memory;
  } catch {
    return memory;
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // Another tab changed it.
  const onStorage = (e: StorageEvent) => e.key === NAV_LAYOUT_KEY && onChange();
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function useNavLayout(): NavLayout {
  return useSyncExternalStore(subscribe, read, () => 'side');
}

/** Switch layout. Pass the click origin to reveal the new layout from that point, like the theme switch. */
export function setNavLayout(next: NavLayout, origin?: { x: number; y: number }) {
  const commit = () => {
    try {
      localStorage.setItem(NAV_LAYOUT_KEY, next);
    } catch {
      memory = next; // storage unavailable: keep it for this visit
    }
    document.documentElement.dataset.nav = next;
    flushSync(() => listeners.forEach((l) => l()));
  };

  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    commit();
    return;
  }
  const root = document.documentElement;
  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? 0;
  root.style.setProperty('--reveal-x', `${x}px`);
  root.style.setProperty('--reveal-y', `${y}px`);
  root.style.setProperty('--reveal-r', `${Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))}px`);
  document.startViewTransition(commit);
}
