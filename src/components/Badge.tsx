import type { ReactNode } from 'react';
import type { Level, TopicStatus } from '@/lib/content/schema';
import { HUE, type Hue } from './ui/hues';

/** Tones are theme tokens, so badges follow the active theme. Semantic tones keep their one meaning (see ui/hues.ts). */
type Tone = Hue | 'soft' | 'strong' | 'outline';

const toneClass = (tone: Tone) => {
  switch (tone) {
    case 'neutral':
      return 'bg-subtle text-fg-soft border-line';
    case 'soft':
      return 'bg-accent-soft text-accent-ink border-transparent';
    case 'strong':
      return 'bg-accent text-on-accent border-accent';
    case 'outline':
      return 'bg-transparent text-muted border-line border-dashed';
    default:
      return `${HUE[tone].soft} ${HUE[tone].ink} border-transparent`;
  }
};

export function Badge({ tone = 'neutral', children, title, icon }: { tone?: Tone; children: ReactNode; title?: string; icon?: ReactNode }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${toneClass(tone)}`}>
      {icon}
      {children}
    </span>
  );
}

/** Foundation → Senior → Architect: neutral, then learning blue, then special purple. The label carries the meaning. */
const LEVEL_TONE: Record<Level, Tone> = { Foundation: 'neutral', Senior: 'info', Architect: 'special' };
export const LevelBadge = ({ level }: { level: Level }) => <Badge tone={LEVEL_TONE[level]}>{level}</Badge>;

export function StatusBadge({ status }: { status: TopicStatus }) {
  if (status === 'complete') return null;
  return status === 'draft' ? <Badge tone="outline">Draft</Badge> : <Badge tone="outline">Coming soon</Badge>;
}
