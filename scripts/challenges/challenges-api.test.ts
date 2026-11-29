// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { createApp, pastDeadline } from '../../api/_lib/app.ts';
import { createSessionToken } from '../../api/_lib/auth.ts';
import { reviewMean, type ChallengesRepo } from '../../api/_lib/challenges-repo.ts';
import type { NotesRepo } from '../../api/_lib/repo.ts';
import { CLIENT_HEADER } from '../../src/lib/notes/types.ts';
import type { Attempt, Review } from '../../src/lib/challenges/types.ts';
import { validateReview, ReviewError } from './review.ts';

/** In-memory attempts with the same status rules as the Neon repo. */
function memoryRepo(): ChallengesRepo & { attempts: Map<string, Attempt> } {
  const attempts = new Map<string, Attempt>();
  const now = () => new Date().toISOString();
  const clone = (a: Attempt): Attempt => {
    const latest = a.reviews[0];
    return structuredClone({ ...a, reviewScore: latest ? reviewMean(latest.scores) : null });
  };
  return {
    attempts,
    async list(challengeId) {
      return [...attempts.values()].filter((a) => !challengeId || a.challengeId === challengeId).map(clone);
    },
    async get(id) {
      const a = attempts.get(id);
      return a ? clone(a) : null;
    },
    async create({ challengeId, mode, timeLimitMin }) {
      const id = randomUUID();
      const a: Attempt = {
        id, challengeId, mode, status: 'draft', startedAt: now(), submittedAt: null, timeLimitMin, elapsedSec: 0, hintsRevealed: [],
        selfScores: {}, reviewScore: null, updatedAt: now(), sections: {}, reflection: '', reviews: [],
      };
      attempts.set(id, a);
      return clone(a);
    },
    async update(id, input) {
      const a = attempts.get(id);
      if (!a) return null;
      Object.assign(a, input, { updatedAt: now() });
      return clone(a);
    },
    async submit(id, input) {
      const a = attempts.get(id);
      if (!a || a.status !== 'draft') return null;
      Object.assign(a, input, { status: 'submitted', submittedAt: now(), updatedAt: now() });
      return clone(a);
    },
    async remove(id) {
      return attempts.delete(id);
    },
    async addReview(attemptId, review) {
      const a = attempts.get(attemptId);
      if (!a || a.status === 'draft') return null;
      const saved: Review = { ...review, id: randomUUID(), attemptId, createdAt: now() };
      a.reviews.unshift(saved);
      a.status = 'reviewed';
      return saved;
    },
    async removeReview(id) {
      for (const a of attempts.values()) {
        const i = a.reviews.findIndex((r) => r.id === id);
        if (i === -1) continue;
        a.reviews.splice(i, 1);
        if (!a.reviews.length) a.status = 'submitted';
        return true;
      }
      return false;
    },
  };
}

const SECRET = 'test-secret';

function setup() {
  const repo = memoryRepo();
  const app = createApp({ repo: () => ({}) as NotesRepo, challenges: () => repo, password: 'pw', sessionSecret: SECRET });
  const cookie = `notes_session=${createSessionToken(SECRET)}`;
  const call = async (path: string, { method = 'GET', body, auth = true }: { method?: string; body?: unknown; auth?: boolean } = {}) => {
    const headers = new Headers({ [CLIENT_HEADER]: '1' });
    if (auth) headers.set('cookie', cookie);
    if (body !== undefined) headers.set('content-type', 'application/json');
    const res = await app(new Request(`https://app.test/api/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }));
    type Body = { attempt: Attempt; attempts: Attempt[]; error: string };
    return { status: res.status, body: (res.status === 204 ? {} : await res.json()) as Body };
  };
  const start = async (mode: 'timed' | 'take-home' = 'take-home') =>
    (await call('attempts', { method: 'POST', body: { challengeId: 'payments-ledger', mode, timeLimitMin: mode === 'timed' ? 45 : undefined } })).body.attempt;
  return { repo, call, start };
}

describe('attempts API', () => {
  it('needs a session', async () => {
    const { call } = setup();
    expect((await call('attempts', { auth: false })).status).toBe(401);
  });

  it('creates, saves, lists and submits a take-home attempt', async () => {
    const { call, start } = setup();
    const a = await start();
    expect(a).toMatchObject({ status: 'draft', mode: 'take-home', timeLimitMin: null });

    const saved = await call(`attempts/${a.id}`, {
      method: 'PATCH',
      body: { sections: { 'data-model': '<p>Accounts and entries</p><script>alert(1)</script>' }, hintsRevealed: [1, 0, 1], elapsedSec: 600 },
    });
    expect(saved.status).toBe(200);
    expect(saved.body.attempt.sections['data-model']).toBe('<p>Accounts and entries</p>');
    expect(saved.body.attempt.hintsRevealed).toEqual([0, 1]);

    const list = await call('attempts?challenge=payments-ledger');
    expect(list.body.attempts.map((x) => x.id)).toEqual([a.id]);
    expect((await call('attempts?challenge=other')).body.attempts).toEqual([]);

    // Scoring is only for submitted attempts.
    expect((await call(`attempts/${a.id}`, { method: 'PATCH', body: { selfScores: { design: 3 } } })).status).toBe(409);

    const submitted = await call(`attempts/${a.id}/submit`, { method: 'POST', body: { elapsedSec: 900 } });
    expect(submitted.body.attempt).toMatchObject({ status: 'submitted', elapsedSec: 900 });
    expect(submitted.body.attempt.submittedAt).toBeTruthy();
    expect((await call(`attempts/${a.id}/submit`, { method: 'POST', body: {} })).status).toBe(409);
  });

  it('locks a submitted attempt except for self-scores and the reflection', async () => {
    const { call, start } = setup();
    const a = await start();
    await call(`attempts/${a.id}/submit`, { method: 'POST', body: {} });
    const edit = await call(`attempts/${a.id}`, { method: 'PATCH', body: { sections: { x: '<p>late</p>' } } });
    expect(edit.status).toBe(409);
    expect(edit.body.error).toMatch(/can't be edited/);
    const scored = await call(`attempts/${a.id}`, { method: 'PATCH', body: { selfScores: { design: 3, cost: 2 }, reflection: 'Missed reconciliation.' } });
    expect(scored.body.attempt).toMatchObject({ selfScores: { design: 3, cost: 2 }, reflection: 'Missed reconciliation.' });
    expect((await call(`attempts/${a.id}`, { method: 'PATCH', body: { selfScores: { design: 5 } } })).status).toBe(400);
  });

  it('validates new attempts', async () => {
    const { call } = setup();
    expect((await call('attempts', { method: 'POST', body: { challengeId: 'Bad Id', mode: 'take-home' } })).status).toBe(400);
    expect((await call('attempts', { method: 'POST', body: { challengeId: 'x', mode: 'sprint' } })).status).toBe(400);
    expect((await call('attempts', { method: 'POST', body: { challengeId: 'x', mode: 'timed' } })).status).toBe(400);
    expect((await call('attempts', { method: 'POST', body: { challengeId: 'x', mode: 'timed', timeLimitMin: 45 } })).status).toBe(201);
  });

  it('stops saving a timed attempt after its deadline, but still lets it be submitted as it was', async () => {
    const { call, start, repo } = setup();
    const a = await start('timed');
    await call(`attempts/${a.id}`, { method: 'PATCH', body: { sections: { design: '<p>in time</p>' } } });
    repo.attempts.get(a.id)!.startedAt = new Date(Date.now() - 50 * 60_000).toISOString();

    expect((await call(`attempts/${a.id}`, { method: 'PATCH', body: { sections: { design: '<p>late</p>' } } })).status).toBe(409);
    const submitted = await call(`attempts/${a.id}/submit`, { method: 'POST', body: { sections: { design: '<p>late</p>' } } });
    expect(submitted.body.attempt).toMatchObject({ status: 'submitted', sections: { design: '<p>in time</p>' } });
  });

  it('deletes attempts', async () => {
    const { call, start } = setup();
    const a = await start();
    expect((await call(`attempts/${a.id}`, { method: 'DELETE' })).status).toBe(204);
    expect((await call(`attempts/${a.id}`)).status).toBe(404);
    expect((await call('attempts/not-a-uuid')).status).toBe(404);
  });
});

describe('pastDeadline', () => {
  const startedAt = '2026-11-28T10:00:00.000Z';
  it('allows the time limit plus a grace period', () => {
    const at = (min: number) => Date.parse(startedAt) + min * 60_000;
    expect(pastDeadline({ mode: 'timed', timeLimitMin: 45, startedAt }, at(46))).toBe(false);
    expect(pastDeadline({ mode: 'timed', timeLimitMin: 45, startedAt }, at(48))).toBe(true);
    expect(pastDeadline({ mode: 'take-home', timeLimitMin: null, startedAt }, at(10_000))).toBe(false);
  });
});

describe('validateReview', () => {
  const rubric = [{ key: 'design' }, { key: 'cost' }];
  const topics = new Set(['caching', 'finops']);
  const good = {
    scores: { design: { score: 3, comment: 'Solid ledger model.' }, cost: { score: 2, comment: 'No numbers.' } },
    summary: 'Good core design; cost is hand-waved.',
    strengths: ['Double-entry from the start'],
    gaps: ['No cost estimate'],
    nextTopics: ['finops'],
  };

  it('accepts a complete review', () => {
    expect(validateReview(good, rubric, topics)).toMatchObject({ reviewer: 'claude', scores: { design: { score: 3 } }, nextTopics: ['finops'] });
  });

  it('lists every problem', () => {
    const bad = { ...good, scores: { design: { score: 7, comment: '' }, extra: { score: 2, comment: 'x' } }, strengths: [], nextTopics: ['nope'] };
    try {
      validateReview(bad, rubric, topics);
      expect.unreachable();
    } catch (e) {
      expect((e as ReviewError).problems).toEqual([
        'scores.extra: not a rubric dimension (expected design, cost)',
        'scores.design.score: must be 1–4',
        'scores.design.comment: required',
        'scores.cost: missing',
        'strengths: 1–8 non-empty strings',
        'nextTopics: unknown topic "nope"',
      ]);
    }
  });
});
