import type { ReviewWrite } from '../../api/_lib/challenges-repo.ts';
import type { RubricDimension } from '../../src/lib/content/schema.ts';
import { RUBRIC_MAX, RUBRIC_MIN } from '../../src/lib/content/constants.ts';

export class ReviewError extends Error {
  constructor(readonly problems: string[]) {
    super(`Review is invalid:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  }
}

const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === 'string' && s.trim().length > 0);

/**
 * Checks a review file against the challenge's rubric before it is stored:
 *   { "scores": { "<rubric key>": { "score": 1-4, "comment": "…" } }, "summary": "…",
 *     "strengths": ["…"], "gaps": ["…"], "nextTopics": ["topic-id"] }
 * Every rubric dimension must be scored, and nothing else.
 */
export function validateReview(raw: unknown, rubric: Pick<RubricDimension, 'key'>[], topicIds: ReadonlySet<string>): ReviewWrite {
  const problems: string[] = [];
  const r = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const keys = rubric.map((d) => d.key);

  const scores: ReviewWrite['scores'] = {};
  const given = r.scores && typeof r.scores === 'object' && !Array.isArray(r.scores) ? (r.scores as Record<string, unknown>) : null;
  if (!given) problems.push('scores must be an object keyed by rubric dimension');
  else {
    for (const key of Object.keys(given)) if (!keys.includes(key)) problems.push(`scores.${key}: not a rubric dimension (expected ${keys.join(', ')})`);
    for (const key of keys) {
      const s = given[key] as { score?: unknown; comment?: unknown } | undefined;
      if (!s) {
        problems.push(`scores.${key}: missing`);
        continue;
      }
      if (!Number.isInteger(s.score) || (s.score as number) < RUBRIC_MIN || (s.score as number) > RUBRIC_MAX) problems.push(`scores.${key}.score: must be ${RUBRIC_MIN}–${RUBRIC_MAX}`);
      if (typeof s.comment !== 'string' || !s.comment.trim()) problems.push(`scores.${key}.comment: required`);
      scores[key] = { score: s.score as number, comment: String(s.comment ?? '').trim() };
    }
  }
  if (typeof r.summary !== 'string' || !r.summary.trim()) problems.push('summary: required');
  for (const field of ['strengths', 'gaps'] as const) {
    if (!strings(r[field]) || r[field].length < 1 || r[field].length > 8) problems.push(`${field}: 1–8 non-empty strings`);
  }
  const nextTopics = r.nextTopics ?? [];
  if (!strings(nextTopics) || nextTopics.length > 6) problems.push('nextTopics: up to 6 topic ids');
  else for (const t of nextTopics) if (!topicIds.has(t)) problems.push(`nextTopics: unknown topic "${t}"`);

  if (problems.length) throw new ReviewError(problems);
  return {
    reviewer: 'claude',
    scores,
    summary: (r.summary as string).trim(),
    strengths: (r.strengths as string[]).map((s) => s.trim()),
    gaps: (r.gaps as string[]).map((s) => s.trim()),
    nextTopics: nextTopics as string[],
  };
}
