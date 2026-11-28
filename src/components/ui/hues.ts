/**
 * The colour-coding system. Each semantic hue has ONE meaning across the app (see src/styles/themes.css):
 *   info     learning content          success  learned / correct / complete
 *   warning  in progress / due         danger   errors / destructive
 *   special  achievements / bookmarks  insight  stats / progress
 * Class names are spelled out in full so Tailwind can find them.
 */
export type Hue = 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'special' | 'insight' | 'neutral';

export const HUE: Record<Hue, { icon: string; ink: string; soft: string; fill: string; border: string; stroke: string }> = {
  accent: { icon: 'text-accent', ink: 'text-accent-ink', soft: 'bg-accent-soft', fill: 'bg-accent', border: 'border-accent', stroke: 'stroke-accent' },
  info: { icon: 'text-info', ink: 'text-info-ink', soft: 'bg-info-soft', fill: 'bg-info', border: 'border-info', stroke: 'stroke-info' },
  success: { icon: 'text-success', ink: 'text-success-ink', soft: 'bg-success-soft', fill: 'bg-success', border: 'border-success', stroke: 'stroke-success' },
  warning: { icon: 'text-warning', ink: 'text-warning-ink', soft: 'bg-warning-soft', fill: 'bg-warning', border: 'border-warning', stroke: 'stroke-warning' },
  danger: { icon: 'text-danger', ink: 'text-danger-ink', soft: 'bg-danger-soft', fill: 'bg-danger', border: 'border-danger', stroke: 'stroke-danger' },
  special: { icon: 'text-special', ink: 'text-special-ink', soft: 'bg-special-soft', fill: 'bg-special', border: 'border-special', stroke: 'stroke-special' },
  insight: { icon: 'text-insight', ink: 'text-insight-ink', soft: 'bg-insight-soft', fill: 'bg-insight', border: 'border-insight', stroke: 'stroke-insight' },
  neutral: { icon: 'text-muted', ink: 'text-fg-soft', soft: 'bg-subtle', fill: 'bg-muted', border: 'border-line', stroke: 'stroke-muted' },
};
