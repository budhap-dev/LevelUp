/**
 * Design-challenge attempt shapes, shared by the browser client (src/lib/challenges/client.ts), the serverless
 * API (api/_lib) and the CLI (scripts/challenges). Type-only, plus a few constants.
 */

export type AttemptMode = 'timed' | 'take-home';
export type AttemptStatus = 'draft' | 'submitted' | 'reviewed';

/** One rubric score from a reviewer, with the reason. */
export interface ReviewScore {
  score: number;
  comment: string;
}

export interface Review {
  id: string;
  attemptId: string;
  reviewer: 'claude';
  /** Rubric dimension key → score. */
  scores: Record<string, ReviewScore>;
  summary: string;
  strengths: string[];
  gaps: string[];
  /** Topic ids worth revisiting. */
  nextTopics: string[];
  createdAt: string;
}

export interface AttemptSummary {
  id: string;
  challengeId: string;
  mode: AttemptMode;
  status: AttemptStatus;
  startedAt: string;
  submittedAt: string | null;
  /** Minutes allowed in timed mode; null for take-home. */
  timeLimitMin: number | null;
  /** Active seconds spent (take-home) or seconds from start to submission (timed). */
  elapsedSec: number;
  hintsRevealed: number[];
  /** Rubric dimension key → 1…4, set by the learner after submitting. */
  selfScores: Record<string, number>;
  /** Mean of the latest review's scores, if reviewed. */
  reviewScore: number | null;
  updatedAt: string;
}

export interface Attempt extends AttemptSummary {
  /** Deliverable key → sanitised editor HTML. */
  sections: Record<string, string>;
  reflection: string;
  /** Newest first. */
  reviews: Review[];
}

export interface NewAttempt {
  challengeId: string;
  mode: AttemptMode;
  timeLimitMin?: number;
}

/** Fields a draft accepts. */
export interface DraftUpdate {
  sections?: Record<string, string>;
  hintsRevealed?: number[];
  elapsedSec?: number;
}

/** Fields a submitted (or reviewed) attempt still accepts. */
export interface ReflectionUpdate {
  selfScores?: Record<string, number>;
  reflection?: string;
}

export type AttemptUpdate = DraftUpdate & ReflectionUpdate;

/** A timed attempt may be saved and submitted this long after its deadline (clock skew, a slow last save). */
export const DEADLINE_GRACE_SEC = 120;
export const MAX_TIME_LIMIT_MIN = 240;
export const MAX_REFLECTION = 20_000;
