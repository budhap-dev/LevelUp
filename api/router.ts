/**
 * The Notes and Challenges API: one Vercel Function behind every /api/* path (see the rewrite in vercel.json).
 * Locally, `npm run dev` serves the same handler through a Vite middleware (vite.config.ts).
 *
 * Environment: DATABASE_URL (Neon), NOTES_PASSWORD, NOTES_SESSION_SECRET.
 */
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

export default { fetch: handle };
