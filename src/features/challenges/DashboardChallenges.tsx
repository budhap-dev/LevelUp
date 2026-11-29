import { useEffect, useState } from 'react';
import { challenges, getChallengeMeta } from '@/lib/content';
import { challengesApi } from '@/lib/challenges/client';
import type { AttemptSummary } from '@/lib/challenges/types';
import { NAV } from '@/app/navItems';
import { Icon } from '@/components/Icon';
import { CardLink } from '@/components/ui/Card';
import { IconTile } from '@/components/ui/IconTile';

/**
 * Dashboard card for design challenges: continue a draft, or see the latest review. Attempts live on the server,
 * so when they can't be fetched (locked, offline) the card just invites you to try one.
 */
export function DashboardChallenges() {
  const [attempts, setAttempts] = useState<AttemptSummary[] | null>(null);
  useEffect(() => {
    if (!challenges.length) return;
    const ctrl = new AbortController();
    challengesApi.list(undefined, ctrl.signal).then(setAttempts, () => setAttempts([]));
    return () => ctrl.abort();
  }, []);
  if (!challenges.length) return null;

  const draft = attempts?.find((a) => a.status === 'draft' && getChallengeMeta(a.challengeId));
  const reviewed = attempts?.find((a) => a.reviewScore !== null && getChallengeMeta(a.challengeId));
  const target = draft ?? reviewed;
  const meta = target && getChallengeMeta(target.challengeId);

  return (
    <CardLink
      to={target && meta ? `/challenges/${meta.id}/attempts/${target.id}` : NAV.challenges.to}
      className="group mt-6 flex items-center gap-4 p-5"
    >
      <IconTile name={NAV.challenges.icon} hue={NAV.challenges.hue} />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold tracking-[0.06em] text-warning-ink uppercase">Design challenges</span>
        <span className="mt-1 block font-display font-bold text-fg">
          {draft && meta ? `Continue: ${meta.title}` : reviewed && meta ? `Reviewed: ${meta.title} · ${reviewed.reviewScore}/4` : 'Practise designing against a realistic brief'}
        </span>
        <span className="mt-0.5 block text-sm text-muted">
          {draft ? (draft.mode === 'timed' ? 'Timed attempt in progress' : 'Take-home attempt in progress') : `${challenges.length} challenges, timed or take-home, reviewed by Claude`}
        </span>
      </span>
      <Icon name="chevron" className="size-5 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-accent-ink" />
    </CardLink>
  );
}
