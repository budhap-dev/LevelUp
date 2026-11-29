import { useCallback, useEffect, useState } from 'react';
import { useLoaderData, useParams } from 'react-router';
import type { ChallengeBrief } from '@/lib/content/schema';
import { ApiError, challengesApi } from '@/lib/challenges/client';
import type { Attempt } from '@/lib/challenges/types';
import { LockScreen } from '@/components/LockScreen';
import { Icon } from '@/components/Icon';
import { Button } from '@/components/ui/Button';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { useServerAccess } from './shared';
import { Workspace } from './Workspace';
import { Results } from './Results';

export { challengeLoader as loader } from './shared';

/** One attempt: the workspace while it's a draft, the results once submitted. */
export function AttemptPage() {
  const brief = useLoaderData() as ChallengeBrief;
  const { attemptId = '' } = useParams();
  const { access, setAccess } = useServerAccess();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    challengesApi.get(attemptId).then(
      (a) => (a.challengeId === brief.meta.id ? setAttempt(a) : setError('This attempt belongs to a different challenge.')),
      (e: unknown) => {
        if (e instanceof ApiError && e.status === 401) setAccess('locked');
        else setError(e instanceof ApiError && e.status === 404 ? 'Attempt not found. It may have been deleted.' : e instanceof Error ? e.message : 'Couldn’t load the attempt');
      },
    );
  }, [attemptId, brief.meta.id, setAccess]);

  useEffect(() => {
    if (access === 'unlocked') load();
  }, [access, load]);

  if (access === 'locked') return <LockScreen title="Unlock to continue" onUnlocked={() => setAccess('unlocked')} />;
  if (error || (typeof access === 'object' && access.error)) {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger-ink">
          {error ?? (access as { error: string }).error}
        </p>
        <Button onClick={load} className="mt-5" leading={<Icon name="refresh" className="size-4" />}>
          Try again
        </Button>
      </div>
    );
  }
  if (!attempt) {
    return (
      <div className="mx-auto max-w-6xl" aria-busy="true">
        <p className="sr-only">Opening the attempt…</p>
        <ListSkeleton rows={4} />
      </div>
    );
  }
  return attempt.status === 'draft' ? (
    <Workspace key={attempt.id} brief={brief} attempt={attempt} onSubmitted={setAttempt} onLocked={() => setAccess('locked')} />
  ) : (
    <Results key={attempt.id} brief={brief} attempt={attempt} onChange={setAttempt} />
  );
}
