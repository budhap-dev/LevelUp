/**
 * The Notes and Challenges API: one Vercel Function behind every /api/* path (see the rewrite in vercel.json).
 * Locally, `npm run dev` serves the same handler through a Vite middleware (vite.config.ts).
 *
 * Environment: DATABASE_URL (Neon), NOTES_PASSWORD, NOTES_SESSION_SECRET.
 *
 * GET /api/health is answered here, before the passphrase gate, so App Control Tower
 * (budhap-dev/AppControlTower) can see whether Neon is up. See health() below.
 */
import { neon } from '@neondatabase/serverless';
import { createApp } from './_lib/app.js';
import { createNeonRepo, type NotesRepo } from './_lib/repo.js';
import { createNeonChallengesRepo, type ChallengesRepo } from './_lib/challenges-repo.js';

let repo: NotesRepo | undefined;
let challenges: ChallengesRepo | undefined;
const databaseUrl = () => {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  return process.env.DATABASE_URL;
};

const handle = createApp({
  repo: () => (repo ??= createNeonRepo(databaseUrl())),
  challenges: () => (challenges ??= createNeonChallengesRepo(databaseUrl())),
  get password() {
    return process.env.NOTES_PASSWORD;
  },
  get sessionSecret() {
    return process.env.NOTES_SESSION_SECRET;
  },
});

const SLOW_MS = 3000; // Neon wakes from scale-to-zero in a second or two; only slower than this is "degraded".
const TIMEOUT_MS = 6000;

/**
 * { ok, version, checks: { neon: "ok" | "degraded" | "fail" } }. Public, so it says only whether the
 * database answers `select 1`, never why not. If HEALTH_TOKEN is set, callers must send it as x-health-token.
 */
async function health(request: Request): Promise<Response> {
  const headers = { 'cache-control': 'no-store' };
  const expected = process.env.HEALTH_TOKEN;
  if (expected && request.headers.get('x-health-token') !== expected) return Response.json({ ok: false }, { status: 401, headers });

  let verdict: 'ok' | 'degraded' | 'fail' = 'fail';
  const url = process.env.DATABASE_URL;
  if (url) {
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        neon(url)`select 1`,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS);
        }),
      ]);
      verdict = Date.now() - started > SLOW_MS ? 'degraded' : 'ok';
    } catch {
      verdict = 'fail';
    } finally {
      clearTimeout(timer);
    }
  }
  return Response.json({ ok: verdict !== 'fail', version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null, checks: { neon: verdict } }, { headers });
}

/** Same path rule as routeOf() in _lib/app.ts: Vercel passes ?path=, local dev the real path. */
const isHealth = (request: Request) => {
  const url = new URL(request.url);
  return request.method === 'GET' && (url.searchParams.get('path') ?? url.pathname.replace(/^\/api\/?/, '')) === 'health';
};

export default { fetch: (request: Request) => (isHealth(request) ? health(request) : handle(request)) };
