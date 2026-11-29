import { neon } from '@neondatabase/serverless';
import type { Attempt, AttemptMode, AttemptStatus, AttemptSummary, Review } from '../../src/lib/challenges/types.js';

/** Columns the API and CLI may change. Status rules (what a draft vs a submitted attempt accepts) live in app.ts. */
export interface AttemptWrite {
  sections?: Record<string, string>;
  hintsRevealed?: number[];
  elapsedSec?: number;
  selfScores?: Record<string, number>;
  reflection?: string;
}

export type ReviewWrite = Omit<Review, 'id' | 'attemptId' | 'createdAt'>;

/** Storage for design-challenge attempts. The API talks to this interface; tests swap in an in-memory version. */
export interface ChallengesRepo {
  list(challengeId?: string): Promise<AttemptSummary[]>;
  get(id: string): Promise<Attempt | null>;
  create(input: { challengeId: string; mode: AttemptMode; timeLimitMin: number | null }): Promise<Attempt>;
  update(id: string, input: AttemptWrite): Promise<Attempt | null>;
  /** Marks a draft submitted (with any final changes). Returns null if it isn't a draft. */
  submit(id: string, input: AttemptWrite): Promise<Attempt | null>;
  remove(id: string): Promise<boolean>;
  /** Stores a review and marks the attempt reviewed. Returns null if the attempt isn't submitted yet. */
  addReview(attemptId: string, review: ReviewWrite): Promise<Review | null>;
  /** Deletes a review; an attempt left with none goes back to submitted. */
  removeReview(id: string): Promise<boolean>;
}

/** Idempotent schema, applied by `npm run challenges -- migrate` (and `npm run notes -- migrate`). */
export const CHALLENGES_SCHEMA = [
  `create table if not exists challenge_attempts (
    id uuid primary key default gen_random_uuid(),
    challenge_id text not null,
    mode text not null check (mode in ('timed', 'take-home')),
    status text not null default 'draft' check (status in ('draft', 'submitted', 'reviewed')),
    started_at timestamptz not null default now(),
    submitted_at timestamptz,
    time_limit_min integer,
    elapsed_sec integer not null default 0,
    hints_revealed jsonb not null default '[]',
    sections jsonb not null default '{}',
    self_scores jsonb not null default '{}',
    reflection text not null default '',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  `create index if not exists challenge_attempts_challenge_idx on challenge_attempts (challenge_id, started_at desc)`,
  `create table if not exists challenge_reviews (
    id uuid primary key default gen_random_uuid(),
    attempt_id uuid not null references challenge_attempts (id) on delete cascade,
    reviewer text not null,
    scores jsonb not null,
    summary text not null,
    strengths jsonb not null default '[]',
    gaps jsonb not null default '[]',
    next_topics jsonb not null default '[]',
    created_at timestamptz not null default now()
  )`,
  `create index if not exists challenge_reviews_attempt_idx on challenge_reviews (attempt_id, created_at desc)`,
];

type Row = Record<string, unknown>;
const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());
const isoOrNull = (v: unknown) => (v === null || v === undefined ? null : iso(v));
/** jsonb arrives parsed from Neon; tolerate a string just in case. */
const jsonb = <T>(v: unknown, fallback: T): T => (v === null || v === undefined ? fallback : typeof v === 'string' ? (JSON.parse(v) as T) : (v as T));

/** Mean of a review's scores, to one decimal. */
export function reviewMean(scores: Record<string, { score: number }> | null | undefined): number | null {
  const values = Object.values(scores ?? {}).map((s) => s.score);
  return values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null;
}

const toSummary = (r: Row): AttemptSummary => ({
  id: String(r.id),
  challengeId: String(r.challenge_id),
  mode: r.mode as AttemptMode,
  status: r.status as AttemptStatus,
  startedAt: iso(r.started_at),
  submittedAt: isoOrNull(r.submitted_at),
  timeLimitMin: r.time_limit_min === null || r.time_limit_min === undefined ? null : Number(r.time_limit_min),
  elapsedSec: Number(r.elapsed_sec),
  hintsRevealed: jsonb<number[]>(r.hints_revealed, []),
  selfScores: jsonb<Record<string, number>>(r.self_scores, {}),
  reviewScore: reviewMean(jsonb<Record<string, { score: number }> | null>(r.latest_scores, null)),
  updatedAt: iso(r.updated_at),
});

const toReview = (r: Row): Review => ({
  id: String(r.id),
  attemptId: String(r.attempt_id),
  reviewer: 'claude',
  scores: jsonb(r.scores, {}),
  summary: String(r.summary),
  strengths: jsonb(r.strengths, []),
  gaps: jsonb(r.gaps, []),
  nextTopics: jsonb(r.next_topics, []),
  createdAt: iso(r.created_at),
});

const SUMMARY_COLUMNS = `a.id, a.challenge_id, a.mode, a.status, a.started_at, a.submitted_at, a.time_limit_min, a.elapsed_sec,
  a.hints_revealed, a.self_scores, a.updated_at,
  (select r.scores from challenge_reviews r where r.attempt_id = a.id order by r.created_at desc limit 1) as latest_scores`;

/** `set` clauses for the columns present in `input`, starting at parameter $2. */
function setClauses(input: AttemptWrite): { sql: string[]; params: unknown[] } {
  const sql: string[] = [];
  const params: unknown[] = [];
  const add = (column: string, value: unknown, cast = '') => {
    params.push(value);
    sql.push(`${column} = $${params.length + 1}${cast}`);
  };
  if (input.sections !== undefined) add('sections', JSON.stringify(input.sections), '::jsonb');
  if (input.hintsRevealed !== undefined) add('hints_revealed', JSON.stringify(input.hintsRevealed), '::jsonb');
  if (input.elapsedSec !== undefined) add('elapsed_sec', input.elapsedSec);
  if (input.selfScores !== undefined) add('self_scores', JSON.stringify(input.selfScores), '::jsonb');
  if (input.reflection !== undefined) add('reflection', input.reflection);
  return { sql, params };
}

export function createNeonChallengesRepo(databaseUrl: string): ChallengesRepo {
  const sql = neon(databaseUrl);
  const q = (text: string, params: unknown[] = []) => sql.query(text, params) as Promise<Row[]>;

  const get = async (id: string): Promise<Attempt | null> => {
    const [attempts, reviews] = (await sql.transaction([
      sql.query(`select ${SUMMARY_COLUMNS}, a.sections, a.reflection from challenge_attempts a where a.id = $1`, [id]),
      sql.query(`select * from challenge_reviews where attempt_id = $1 order by created_at desc`, [id]),
    ])) as [Row[], Row[]];
    const a = attempts[0];
    if (!a) return null;
    return { ...toSummary(a), sections: jsonb(a.sections, {}), reflection: String(a.reflection), reviews: reviews.map(toReview) };
  };

  return {
    async list(challengeId) {
      const rows = challengeId
        ? await q(`select ${SUMMARY_COLUMNS} from challenge_attempts a where a.challenge_id = $1 order by a.started_at desc limit 200`, [challengeId])
        : await q(`select ${SUMMARY_COLUMNS} from challenge_attempts a order by a.updated_at desc limit 200`);
      return rows.map(toSummary);
    },

    get,

    async create({ challengeId, mode, timeLimitMin }) {
      const [row] = await q(`insert into challenge_attempts (challenge_id, mode, time_limit_min) values ($1, $2, $3) returning id`, [challengeId, mode, timeLimitMin]);
      return (await get(String(row!.id)))!;
    },

    async update(id, input) {
      const { sql: sets, params } = setClauses(input);
      const rows = await q(`update challenge_attempts set ${[...sets, 'updated_at = now()'].join(', ')} where id = $1 returning id`, [id, ...params]);
      return rows.length ? get(id) : null;
    },

    async submit(id, input) {
      const { sql: sets, params } = setClauses(input);
      const rows = await q(
        `update challenge_attempts set ${[...sets, `status = 'submitted'`, 'submitted_at = now()', 'updated_at = now()'].join(', ')}
         where id = $1 and status = 'draft' returning id`,
        [id, ...params],
      );
      return rows.length ? get(id) : null;
    },

    async remove(id) {
      return (await q(`delete from challenge_attempts where id = $1 returning id`, [id])).length > 0;
    },

    async addReview(attemptId, review) {
      const rows = await q(
        `with ins as (
           insert into challenge_reviews (attempt_id, reviewer, scores, summary, strengths, gaps, next_topics)
           select id, $2, $3::jsonb, $4, $5::jsonb, $6::jsonb, $7::jsonb from challenge_attempts where id = $1 and status <> 'draft'
           returning *
         ), touch as (
           update challenge_attempts set status = 'reviewed', updated_at = now() where id = $1 and exists (select 1 from ins)
         )
         select * from ins`,
        [
          attemptId,
          review.reviewer,
          JSON.stringify(review.scores),
          review.summary,
          JSON.stringify(review.strengths),
          JSON.stringify(review.gaps),
          JSON.stringify(review.nextTopics),
        ],
      );
      return rows[0] ? toReview(rows[0]) : null;
    },

    async removeReview(id) {
      const rows = await q(`delete from challenge_reviews where id = $1 returning attempt_id`, [id]);
      if (!rows[0]) return false;
      await q(
        `update challenge_attempts set status = 'submitted', updated_at = now()
         where id = $1 and status = 'reviewed' and not exists (select 1 from challenge_reviews where attempt_id = $1)`,
        [rows[0].attempt_id],
      );
      return true;
    },
  };
}
