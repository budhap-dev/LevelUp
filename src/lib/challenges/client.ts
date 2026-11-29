import { request, sendJson } from '@/lib/notes/client';
import type { Attempt, AttemptSummary, AttemptUpdate, DraftUpdate, NewAttempt } from './types';

export { NotesApiError as ApiError } from '@/lib/notes/client';

/** Design-challenge attempts, stored with the notes in Neon behind the same passphrase. */
export const challengesApi = {
  list: (challengeId?: string, signal?: AbortSignal) =>
    request<{ attempts: AttemptSummary[] }>(`attempts${challengeId ? `?challenge=${encodeURIComponent(challengeId)}` : ''}`, { signal }).then((r) => r.attempts),
  get: (id: string) => request<{ attempt: Attempt }>(`attempts/${id}`).then((r) => r.attempt),
  create: (input: NewAttempt) => request<{ attempt: Attempt }>('attempts', sendJson('POST', input)).then((r) => r.attempt),
  update: (id: string, input: AttemptUpdate) => request<{ attempt: Attempt }>(`attempts/${id}`, sendJson('PATCH', input)).then((r) => r.attempt),
  submit: (id: string, input: DraftUpdate = {}) => request<{ attempt: Attempt }>(`attempts/${id}/submit`, sendJson('POST', input)).then((r) => r.attempt),
  remove: (id: string) => request<void>(`attempts/${id}`, { method: 'DELETE' }),
};
