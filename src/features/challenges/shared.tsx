import { useCallback, useEffect, useMemo, useState } from 'react';
import type { LoaderFunctionArgs } from 'react-router';
import { CHALLENGE_AREAS, type ChallengeArea, type ChallengeLevel } from '@/lib/content/constants';
import { challenges, loadChallenge } from '@/lib/content';
import type { ChallengeBrief } from '@/lib/content/schema';
import type { AttemptStatus, AttemptSummary } from '@/lib/challenges/types';
import { challengesApi } from '@/lib/challenges/client';
import { notesApi } from '@/lib/notes/client';
import { Badge } from '@/components/Badge';
import { Icon } from '@/components/Icon';
import type { IconName } from '@/components/Icon';
import type { Hue } from '@/components/ui/hues';

/** Each area's icon. Challenges are practice, so their tiles share the practice hue (amber) like Interview and Flashcards. */
export const AREA_ICON: Record<ChallengeArea, IconName> = {
  'cloud-platform': 'cloud',
  'system-design': 'server',
  migration: 'route',
  'solution-architecture': 'network',
  security: 'shield',
  ai: 'sparkles',
  leadership: 'users',
  data: 'database',
  frontend: 'code',
};
export const areaTitle = (id: ChallengeArea) => CHALLENGE_AREAS.find((a) => a.id === id)?.title ?? id;

const LEVEL_TONE: Record<ChallengeLevel, Hue> = { Senior: 'info', Staff: 'special', Principal: 'accent' };
export const ChallengeLevelBadge = ({ level }: { level: ChallengeLevel }) => <Badge tone={LEVEL_TONE[level]}>{level}</Badge>;

export const STATUS_LABEL: Record<AttemptStatus, string> = { draft: 'In progress', submitted: 'Submitted', reviewed: 'Reviewed' };
const STATUS_TONE: Record<AttemptStatus, Hue> = { draft: 'warning', submitted: 'info', reviewed: 'success' };
export const AttemptStatusBadge = ({ status }: { status: AttemptStatus }) => <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;

/** "1 h 05 min", "12 min", "45 s". */
export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}

/** "44:59" / "1:02:03" for a running clock. */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const formatDate = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Mean of self-scores, to one decimal, or null when none are set. */
export function selfMean(scores: Record<string, number>): number | null {
  const v = Object.values(scores);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
}

/** What the catalogue shows for a challenge, from its attempts (newest first). */
export function challengeProgress(attempts: AttemptSummary[]) {
  const draft = attempts.find((a) => a.status === 'draft');
  const reviewed = attempts.filter((a) => a.reviewScore !== null).map((a) => a.reviewScore!);
  const done = attempts.filter((a) => a.status !== 'draft').length;
  return { draft, done, best: reviewed.length ? Math.max(...reviewed) : null };
}
export type ChallengeProgress = ReturnType<typeof challengeProgress>;

/**
 * Every challenge's progress, from the learner's attempts. Until the attempts API answers, and when it can't
 * (locked, offline), every challenge reads as not started.
 */
export function useChallengeProgress() {
  const { access } = useServerAccess();
  const [attempts, setAttempts] = useState<AttemptSummary[] | null>(null);
  useEffect(() => {
    if (access !== 'unlocked') return;
    const ctrl = new AbortController();
    challengesApi.list(undefined, ctrl.signal).then(setAttempts, () => setAttempts([]));
    return () => ctrl.abort();
  }, [access]);
  const progress = useMemo(() => {
    const byChallenge = new Map<string, AttemptSummary[]>();
    for (const a of attempts ?? []) byChallenge.set(a.challengeId, [...(byChallenge.get(a.challengeId) ?? []), a]);
    return new Map(challenges.map((c) => [c.id, challengeProgress(byChallenge.get(c.id) ?? [])]));
  }, [attempts]);
  return { access, progress };
}

/** "In progress", "Best review 3/4" or "2 submitted" for a challenge card; nothing when it's not started. */
export function ChallengeProgressBadges({ progress: p }: { progress: ChallengeProgress | undefined }) {
  if (!p) return null;
  return (
    <>
      {p.draft && <Badge tone="warning">In progress</Badge>}
      {p.best !== null ? (
        <Badge tone="success" icon={<Icon name="trophy" className="size-3.5" />}>
          Best review {p.best}/4
        </Badge>
      ) : (
        p.done > 0 && (
          <Badge tone="info" icon={<Icon name="check" className="size-3.5" />}>
            {p.done} submitted
          </Badge>
        )
      )}
    </>
  );
}

export async function challengeLoader({ params }: LoaderFunctionArgs): Promise<ChallengeBrief> {
  const brief = params.challengeId ? await loadChallenge(params.challengeId) : undefined;
  if (!brief) throw new Response('Challenge not found', { status: 404, statusText: 'Challenge not found' });
  return brief;
}

export type Access = 'checking' | 'locked' | 'unlocked' | { error: string };

/** Whether this browser can reach the attempts API (the passphrase session). */
export function useServerAccess() {
  const [access, setAccess] = useState<Access>('checking');
  const check = useCallback(() => {
    setAccess('checking');
    notesApi.session().then(
      (ok) => setAccess(ok ? 'unlocked' : 'locked'),
      (e: unknown) => setAccess({ error: e instanceof Error ? e.message : 'Something went wrong' }),
    );
  }, []);
  useEffect(check, [check]);
  return { access, setAccess, check };
}
