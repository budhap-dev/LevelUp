import type { ChallengeMeta, LearningPath, TopicMeta } from '@/lib/content/schema';
import { getChallengeMeta, getTopicMeta, paths } from '@/lib/content';
import type { TopicProgress } from '@/lib/progress/types';

export interface PathStepView {
  meta: TopicMeta;
  note?: string;
  optional: boolean;
  learned: boolean;
}

export interface PathProgress {
  steps: PathStepView[];
  /** Required steps only; optional steps never block completion. */
  required: number;
  learned: number;
  /** First required step not yet learned (falls back to the first unlearned optional one). */
  next?: PathStepView;
}

/** Pure: joins a path with topic metadata and the learner's progress. */
export function pathProgress(path: LearningPath, progress: Readonly<Record<string, TopicProgress>>): PathProgress {
  const steps = path.steps.flatMap((s) => {
    const meta = getTopicMeta(s.topicId);
    // The pipeline already rejects unknown ids; this only guards stale generated data.
    return meta ? [{ meta, note: s.note, optional: s.optional, learned: progress[s.topicId]?.state === 'learned' }] : [];
  });
  const required = steps.filter((s) => !s.optional);
  return {
    steps,
    required: required.length,
    learned: required.filter((s) => s.learned).length,
    next: required.find((s) => !s.learned) ?? steps.find((s) => !s.learned),
  };
}

export interface CapstoneView {
  meta: ChallengeMeta;
  note?: string;
}

/** A path's capstone challenges, in order, joined with their metadata. */
export function pathCapstones(path: LearningPath): CapstoneView[] {
  return path.capstones.flatMap((c) => {
    const meta = getChallengeMeta(c.challengeId);
    // The pipeline already rejects unknown ids; this only guards stale generated data.
    return meta ? [{ meta, note: c.note }] : [];
  });
}

/** The paths a challenge fits (its frontmatter `paths`), flagging those it's a capstone of. */
export function challengePaths(challenge: ChallengeMeta): { path: LearningPath; capstone: boolean }[] {
  return paths
    .filter((p) => challenge.paths.includes(p.id))
    .map((path) => ({ path, capstone: path.capstones.some((c) => c.challengeId === challenge.id) }))
    .sort((a, b) => Number(b.capstone) - Number(a.capstone));
}
