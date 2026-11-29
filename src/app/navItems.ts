import type { IconName } from '@/components/Icon';
import type { Hue } from '@/components/ui/hues';

export type NavItem = { to: string; label: string; icon: IconName; hue: Hue; end?: boolean };

/**
 * Every destination's icon and colour, shared by the sidebar and the mobile tab bar so a section looks the same
 * everywhere. Colours follow their meaning: learning content is blue, practice (due work) amber, stats teal,
 * bookmarks purple.
 */
export const NAV = {
  dashboard: { to: '/', label: 'Dashboard', icon: 'dashboard', hue: 'accent', end: true },
  topics: { to: '/topics', label: 'All topics', icon: 'book', hue: 'info', end: true },
  paths: { to: '/paths', label: 'Learning paths', icon: 'route', hue: 'info' },
  summary: { to: '/summary', label: 'Content summary', icon: 'summary', hue: 'insight' },
  interview: { to: '/interview', label: 'Interview mode', icon: 'chat', hue: 'warning' },
  flashcards: { to: '/flashcards', label: 'Flashcards', icon: 'layers', hue: 'warning' },
  challenges: { to: '/challenges', label: 'Design challenges', icon: 'target', hue: 'warning' },
  glossary: { to: '/glossary', label: 'Glossary', icon: 'glossary', hue: 'info' },
  bookmarks: { to: '/bookmarks', label: 'Bookmarks', icon: 'bookmark', hue: 'special' },
  notes: { to: '/notes', label: 'Notes', icon: 'note', hue: 'accent' },
  settings: { to: '/settings', label: 'Settings', icon: 'settings', hue: 'neutral' },
} satisfies Record<string, NavItem>;
