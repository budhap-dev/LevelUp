import { CLIENT_HEADER, MAX_ATTACHMENT_BYTES, type NoteInput } from '../../src/lib/notes/types.js';
import {
  SESSION_COOKIE,
  clearedSessionCookies,
  createSessionToken,
  passwordMatches,
  readCookie,
  sessionCookie,
  verifySessionToken,
} from './auth.js';
import { htmlToText, sanitizeNoteHtml } from './html.js';
import type { NotesRepo } from './repo.js';
import type { AttemptWrite, ChallengesRepo } from './challenges-repo.js';
import { DEADLINE_GRACE_SEC, MAX_REFLECTION, MAX_TIME_LIMIT_MIN, type AttemptStatus, type AttemptSummary } from '../../src/lib/challenges/types.js';
import { RUBRIC_MAX, RUBRIC_MIN } from '../../src/lib/content/constants.js';

export interface AppConfig {
  /** Called lazily so a missing DATABASE_URL only fails requests that need the database. */
  repo: () => NotesRepo;
  /** Design-challenge attempts. Optional so a deployment without it still serves notes. */
  challenges?: () => ChallengesRepo;
  password: string | undefined;
  sessionSecret: string | undefined;
}

export const LOGIN_WINDOW_MINUTES = 15;
export const LOGIN_MAX_FAILURES = 10;
/** Notes can embed draw.io diagrams, so allow up to just under Vercel's 4.5 MB request limit. */
const MAX_JSON_BYTES = 4 * 1024 * 1024;
const MAX_TITLE = 300;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const empty = (status = 204, headers: Record<string, string> = {}) => new Response(null, { status, headers: { 'cache-control': 'no-store', ...headers } });
const fail = (status: number, error: string) => json({ error }, status);

/** Path segments after /api. Vercel rewrites /api/* to /api/router?path=*; local dev passes the real path. */
function routeOf(url: URL): string[] {
  const rewritten = url.searchParams.get('path');
  const raw = rewritten ?? url.pathname.replace(/^\/api\/?/, '');
  return raw.split('/').filter(Boolean).map(decodeURIComponent);
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > MAX_JSON_BYTES) throw new HttpError(413, 'Note is too large');
  const text = await request.text();
  if (text.length > MAX_JSON_BYTES) throw new HttpError(413, 'Note is too large');
  try {
    const body: unknown = JSON.parse(text || '{}');
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, 'Expected a JSON object');
}

function noteWrite(body: Record<string, unknown>) {
  const input: NoteInput = {};
  if (body.title !== undefined) {
    if (typeof body.title !== 'string') throw new HttpError(400, 'title must be a string');
    input.title = body.title.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE);
  }
  if (body.contentHtml !== undefined) {
    if (typeof body.contentHtml !== 'string') throw new HttpError(400, 'contentHtml must be a string');
    input.contentHtml = sanitizeNoteHtml(body.contentHtml);
  }
  return { ...input, contentText: input.contentHtml === undefined ? undefined : htmlToText(input.contentHtml) };
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SECTIONS = 20;
const MAX_ELAPSED_SEC = 60 * 60 * 24 * 30;

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Validates an attempt PATCH/submit body. Sections are sanitised exactly like notes. */
function attemptWrite(body: Record<string, unknown>): AttemptWrite {
  const out: AttemptWrite = {};
  if (body.sections !== undefined) {
    if (!isRecord(body.sections)) throw new HttpError(400, 'sections must be an object');
    const entries = Object.entries(body.sections);
    if (entries.length > MAX_SECTIONS) throw new HttpError(400, 'Too many sections');
    out.sections = {};
    for (const [key, html] of entries) {
      if (!SLUG.test(key) || typeof html !== 'string') throw new HttpError(400, 'sections must map deliverable keys to HTML');
      out.sections[key] = sanitizeNoteHtml(html);
    }
  }
  if (body.hintsRevealed !== undefined) {
    const h = body.hintsRevealed;
    if (!Array.isArray(h) || h.length > MAX_SECTIONS || !h.every((n) => Number.isInteger(n) && n >= 0 && n < MAX_SECTIONS)) {
      throw new HttpError(400, 'hintsRevealed must be a list of hint numbers');
    }
    out.hintsRevealed = [...new Set(h as number[])].sort((a, b) => a - b);
  }
  if (body.elapsedSec !== undefined) {
    const e = body.elapsedSec;
    if (!Number.isInteger(e) || (e as number) < 0 || (e as number) > MAX_ELAPSED_SEC) throw new HttpError(400, 'elapsedSec must be a whole number of seconds');
    out.elapsedSec = e as number;
  }
  if (body.selfScores !== undefined) {
    if (!isRecord(body.selfScores)) throw new HttpError(400, 'selfScores must be an object');
    const entries = Object.entries(body.selfScores);
    if (entries.length > MAX_SECTIONS || !entries.every(([k, v]) => SLUG.test(k) && Number.isInteger(v) && (v as number) >= RUBRIC_MIN && (v as number) <= RUBRIC_MAX)) {
      throw new HttpError(400, `selfScores must map rubric keys to ${RUBRIC_MIN}–${RUBRIC_MAX}`);
    }
    out.selfScores = Object.fromEntries(entries) as Record<string, number>;
  }
  if (body.reflection !== undefined) {
    if (typeof body.reflection !== 'string') throw new HttpError(400, 'reflection must be a string');
    out.reflection = body.reflection.slice(0, MAX_REFLECTION);
  }
  return out;
}

const DRAFT_FIELDS = ['sections', 'hintsRevealed', 'elapsedSec'] as const;
const AFTER_SUBMIT_FIELDS = ['selfScores', 'reflection'] as const;

/** True once a timed attempt is past its deadline plus the grace period. */
export function pastDeadline(a: Pick<AttemptSummary, 'mode' | 'timeLimitMin' | 'startedAt'>, now = Date.now()): boolean {
  if (a.mode !== 'timed' || a.timeLimitMin === null) return false;
  return now > Date.parse(a.startedAt) + (a.timeLimitMin * 60 + DEADLINE_GRACE_SEC) * 1000;
}

function allowedFor(status: AttemptStatus, write: AttemptWrite) {
  const allowed: readonly string[] = status === 'draft' ? DRAFT_FIELDS : AFTER_SUBMIT_FIELDS;
  const bad = Object.keys(write).filter((k) => !allowed.includes(k));
  if (bad.length) {
    throw new HttpError(409, status === 'draft' ? `Submit the attempt before scoring it (${bad.join(', ')})` : `A submitted attempt can't be edited (${bad.join(', ')})`);
  }
}

const clientKey = (request: Request) =>
  request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

/** Images and PDFs open in the browser; anything else (HTML, SVG…) is always downloaded. */
const INLINE_TYPES = /^(image\/(png|jpe?g|gif|webp|avif)|application\/pdf|text\/plain)$/;

function contentDisposition(filename: string, inline: boolean) {
  const ascii = filename.replace(/[^\x20-\x7e]|["\\]/g, '_');
  return `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

function cleanFilename(raw: string | null): string {
  let name = 'file';
  try {
    name = decodeURIComponent(raw ?? '') || name;
  } catch {
    /* keep default */
  }
  // eslint-disable-next-line no-control-regex
  return name.replace(/[\u0000-\u001f\u007f/\\]/g, '_').trim().slice(0, 200) || 'file';
}

export function createApp(config: AppConfig) {
  async function route(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const secure = url.protocol === 'https:';
    const [resource, id, sub, ...rest] = routeOf(url);
    const method = request.method.toUpperCase();

    if (!config.password || !config.sessionSecret) return fail(503, 'Notes are not configured on this server');
    const secret = config.sessionSecret;

    // Custom header: a cross-site page can't set it without a CORS preflight, which this API never grants.
    if (method !== 'GET' && method !== 'HEAD' && request.headers.get(CLIENT_HEADER) !== '1') return fail(403, 'Missing client header');

    // ----- Session -----
    if (resource === 'session' && !id) {
      if (method === 'GET') {
        return verifySessionToken(readCookie(request, SESSION_COOKIE), secret) ? json({ authenticated: true }) : fail(401, 'Locked');
      }
      if (method === 'POST') {
        const repo = config.repo();
        const key = clientKey(request);
        if ((await repo.loginFailures(key, LOGIN_WINDOW_MINUTES)) >= LOGIN_MAX_FAILURES) {
          return fail(429, `Too many attempts. Try again in ${LOGIN_WINDOW_MINUTES} minutes.`);
        }
        const body = await readJson(request);
        if (typeof body.password !== 'string' || !passwordMatches(body.password, config.password)) {
          await repo.recordLoginFailure(key, LOGIN_WINDOW_MINUTES);
          return fail(401, 'Wrong passphrase');
        }
        return empty(204, { 'set-cookie': sessionCookie(createSessionToken(secret), secure) });
      }
      if (method === 'DELETE') {
        const headers = new Headers({ 'cache-control': 'no-store' });
        for (const cookie of clearedSessionCookies(secure)) headers.append('set-cookie', cookie);
        return new Response(null, { status: 204, headers });
      }
      return fail(405, 'Method not allowed');
    }

    // Everything below needs a session.
    if (resource !== 'notes' && resource !== 'attachments' && resource !== 'attempts') return fail(404, 'Not found');
    if (!verifySessionToken(readCookie(request, SESSION_COOKIE), secret)) return fail(401, 'Locked');
    if (id !== undefined && !UUID.test(id)) return fail(404, 'Not found');
    if (rest.length) return fail(404, 'Not found');

    // ----- Design-challenge attempts -----
    if (resource === 'attempts') {
      if (!config.challenges) return fail(503, 'Challenges are not configured on this server');
      const attempts = config.challenges();
      if (!id) {
        if (method === 'GET') {
          const challengeId = url.searchParams.get('challenge') ?? undefined;
          if (challengeId !== undefined && !SLUG.test(challengeId)) return fail(400, 'Unknown challenge');
          return json({ attempts: await attempts.list(challengeId) });
        }
        if (method === 'POST') {
          const body = await readJson(request);
          if (typeof body.challengeId !== 'string' || !SLUG.test(body.challengeId)) return fail(400, 'challengeId is required');
          if (body.mode !== 'timed' && body.mode !== 'take-home') return fail(400, 'mode must be "timed" or "take-home"');
          let timeLimitMin: number | null = null;
          if (body.mode === 'timed') {
            const t = body.timeLimitMin;
            if (!Number.isInteger(t) || (t as number) < 1 || (t as number) > MAX_TIME_LIMIT_MIN) return fail(400, `timeLimitMin must be 1–${MAX_TIME_LIMIT_MIN}`);
            timeLimitMin = t as number;
          }
          return json({ attempt: await attempts.create({ challengeId: body.challengeId, mode: body.mode, timeLimitMin }) }, 201);
        }
        return fail(405, 'Method not allowed');
      }

      if (!sub) {
        if (method === 'GET') {
          const attempt = await attempts.get(id);
          return attempt ? json({ attempt }) : fail(404, 'Attempt not found');
        }
        if (method === 'PATCH') {
          const current = await attempts.get(id);
          if (!current) return fail(404, 'Attempt not found');
          const write = attemptWrite(await readJson(request));
          allowedFor(current.status, write);
          if (current.status === 'draft' && pastDeadline(current)) return fail(409, 'Time is up for this attempt');
          return json({ attempt: await attempts.update(id, write) });
        }
        if (method === 'DELETE') return (await attempts.remove(id)) ? empty() : fail(404, 'Attempt not found');
        return fail(405, 'Method not allowed');
      }

      if (sub === 'submit') {
        if (method !== 'POST') return fail(405, 'Method not allowed');
        const current = await attempts.get(id);
        if (!current) return fail(404, 'Attempt not found');
        if (current.status !== 'draft') return fail(409, 'This attempt is already submitted');
        const write = attemptWrite(await readJson(request));
        allowedFor('draft', write);
        // Out of time: submit what was saved before the deadline and drop late changes.
        const attempt = await attempts.submit(id, pastDeadline(current) ? {} : write);
        return attempt ? json({ attempt }) : fail(409, 'This attempt is already submitted');
      }
      return fail(404, 'Not found');
    }

    const repo = config.repo();

    // ----- Notes -----
    if (resource === 'notes' && !id) {
      if (method === 'GET') return json({ notes: await repo.list((url.searchParams.get('q') ?? '').slice(0, 200)) });
      if (method === 'POST') return json({ note: await repo.create(noteWrite(await readJson(request))) }, 201);
      return fail(405, 'Method not allowed');
    }

    if (resource === 'notes' && id && !sub) {
      if (method === 'GET') {
        const note = await repo.get(id);
        return note ? json({ note }) : fail(404, 'Note not found');
      }
      if (method === 'PATCH') {
        const note = await repo.update(id, noteWrite(await readJson(request)));
        return note ? json({ note }) : fail(404, 'Note not found');
      }
      if (method === 'DELETE') return (await repo.remove(id)) ? empty() : fail(404, 'Note not found');
      return fail(405, 'Method not allowed');
    }

    if (resource === 'notes' && id && sub === 'attachments') {
      if (method !== 'POST') return fail(405, 'Method not allowed');
      const declared = Number(request.headers.get('content-length') ?? 0);
      if (declared > MAX_ATTACHMENT_BYTES) return fail(413, 'Files can be up to 4 MB');
      const data = new Uint8Array(await request.arrayBuffer());
      if (data.byteLength > MAX_ATTACHMENT_BYTES) return fail(413, 'Files can be up to 4 MB');
      if (data.byteLength === 0) return fail(400, 'File is empty');
      const contentType = (request.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase() || 'application/octet-stream';
      const attachment = await repo.addAttachment(id, {
        filename: cleanFilename(request.headers.get('x-filename')),
        contentType: /^[\w.+-]+\/[\w.+-]+$/.test(contentType) ? contentType : 'application/octet-stream',
        data,
      });
      return attachment ? json({ attachment }, 201) : fail(404, 'Note not found');
    }

    // ----- Attachments -----
    if (resource === 'attachments' && id && !sub) {
      if (method === 'GET' || method === 'HEAD') {
        const file = await repo.getAttachment(id);
        if (!file) return fail(404, 'Attachment not found');
        const inline = url.searchParams.get('download') !== '1' && INLINE_TYPES.test(file.meta.contentType);
        return new Response(method === 'HEAD' ? null : (file.data as Uint8Array<ArrayBuffer>), {
          headers: {
            'content-type': file.meta.contentType,
            'content-length': String(file.data.byteLength),
            'content-disposition': contentDisposition(file.meta.filename, inline),
            'cache-control': 'private, max-age=3600',
            'x-content-type-options': 'nosniff',
            // Even if a browser renders the file, it can't run script or reach the app's origin.
            'content-security-policy': "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
          },
        });
      }
      if (method === 'DELETE') return (await repo.removeAttachment(id)) ? empty() : fail(404, 'Attachment not found');
      return fail(405, 'Method not allowed');
    }

    return fail(404, 'Not found');
  }

  return async function handle(request: Request): Promise<Response> {
    try {
      return await route(request);
    } catch (err) {
      if (err instanceof HttpError) return fail(err.status, err.message);
      console.error('[notes api]', err);
      return fail(500, 'Something went wrong');
    }
  };
}
