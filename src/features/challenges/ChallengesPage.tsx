import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { challenges } from '@/lib/content';
import { CHALLENGE_AREAS, CHALLENGE_LEVELS } from '@/lib/content/constants';
import { challengesApi } from '@/lib/challenges/client';
import type { AttemptSummary } from '@/lib/challenges/types';
import { NAV } from '@/app/navItems';
import { Badge } from '@/components/Badge';
import { Icon } from '@/components/Icon';
import { CardLink, staggerIndex } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconTile } from '@/components/ui/IconTile';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchIllustration } from '@/components/ui/illustrations';
import { Select, segmentClass, segmentGroupClass } from '@/components/ui/controls';
import { AREA_ICON, ChallengeLevelBadge, areaTitle, challengeProgress, useServerAccess } from './shared';

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'Not started' },
  { id: 'draft', label: 'In progress' },
  { id: 'done', label: 'Done' },
] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number]['id'];

/** The challenge catalogue: realistic briefs to design against, with your progress on each. */
export function ChallengesPage() {
  const [params, setParams] = useSearchParams();
  const area = params.get('area') ?? '';
  const level = params.get('level') ?? '';
  const status = (params.get('status') ?? 'all') as StatusFilter;
  const setParam = (key: string, value: string) =>
    setParams(
      (p) => {
        if (value && value !== 'all') p.set(key, value);
        else p.delete(key);
        return p;
      },
      { replace: true },
    );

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

  const shown = challenges.filter((c) => {
    if (area && c.area !== area) return false;
    if (level && c.level !== level) return false;
    const p = progress.get(c.id)!;
    if (status === 'new') return !p.draft && !p.done;
    if (status === 'draft') return !!p.draft;
    if (status === 'done') return p.done > 0;
    return true;
  });
  const areasInUse = CHALLENGE_AREAS.filter((a) => challenges.some((c) => c.area === a.id));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Design challenges"
        icon={NAV.challenges.icon}
        hue={NAV.challenges.hue}
        description="Realistic briefs to design against: work through the deliverables, timed like an interview or as a take-home, then compare with a reference solution and get a review from Claude."
      />

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <Select label="Area" value={area} onChange={(e) => setParam('area', e.target.value)} className="w-48">
          <option value="">All areas</option>
          {areasInUse.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}
            </option>
          ))}
        </Select>
        <Select label="Level" value={level} onChange={(e) => setParam('level', e.target.value)} className="w-40">
          <option value="">All levels</option>
          {CHALLENGE_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </Select>
        {access === 'unlocked' && (
          <fieldset className={segmentGroupClass}>
            <legend className="sr-only">Progress</legend>
            {STATUS_FILTERS.map((f) => (
              <label key={f.id} className={segmentClass}>
                <input type="radio" name="challenge-status" className="sr-only" checked={status === f.id} onChange={() => setParam('status', f.id)} />
                {f.label}
              </label>
            ))}
          </fieldset>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState illustration={<SearchIllustration />} title="No challenges match">
          Try another area, level or progress filter.
        </EmptyState>
      ) : (
        <ul className="stagger grid gap-4 md:grid-cols-2">
          {shown.map((c, i) => {
            const p = progress.get(c.id)!;
            return (
              <li key={c.id} style={staggerIndex(i)}>
                <CardLink to={`/challenges/${c.id}`} className="group flex h-full flex-col p-5 sm:p-6">
                  <span className="flex items-start gap-4">
                    <IconTile name={AREA_ICON[c.area]} hue="warning" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold tracking-[0.06em] text-muted uppercase">{areaTitle(c.area)}</span>
                      <h2 className="mt-1 text-lg font-bold text-fg">{c.title}</h2>
                    </span>
                  </span>
                  <span className="mt-3 block flex-1 text-sm text-muted">{c.summary}</span>
                  <span className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-sm">
                    <ChallengeLevelBadge level={c.level} />
                    <Badge icon={<Icon name="clock" className="size-3.5" />}>
                      {c.timedMinutes} min · ~{c.takeHomeHours} h take-home
                    </Badge>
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
                    <Icon name="arrowRight" className="ml-auto size-4 text-accent-ink transition-transform duration-200 group-hover:translate-x-1" />
                  </span>
                </CardLink>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
