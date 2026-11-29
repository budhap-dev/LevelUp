import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '@/app/router';
import type { Attempt } from '@/lib/challenges/types';

vi.mock('@/lib/mermaid', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/mermaid')>()),
  renderMermaidSvg: vi.fn(async () => '<svg data-testid="mermaid-svg"></svg>'),
}));

const CHALLENGE = 'internal-developer-platform';
/** Text that only appears in this challenge's reference solution. */
const SOLUTION_TEXT = /Diagnose first \(weeks 1–4\)/;

/** A stand-in for the attempts API: one passphrase, attempts kept in memory. */
function fakeApi() {
  let unlocked = false;
  const attempts = new Map<string, Attempt>();
  const calls: { method: string; path: string; body: Record<string, unknown> }[] = [];
  const reply = (body: unknown, status = 200) => Promise.resolve(new Response(body === null ? null : JSON.stringify(body), { status }));

  const fetchMock = vi.fn((input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'https://levelup.test');
    const method = init.method ?? 'GET';
    const path = url.pathname.replace('/api/', '');
    const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    calls.push({ method, path, body });
    if (path === 'session') {
      if (method === 'POST') {
        unlocked = body.password === 'open sesame';
        return unlocked ? reply(null, 204) : reply({ error: 'Wrong passphrase' }, 401);
      }
      return unlocked ? reply({ authenticated: true }) : reply({ error: 'Locked' }, 401);
    }
    if (!unlocked) return reply({ error: 'Locked' }, 401);
    if (path === 'attempts' && method === 'GET') {
      const challenge = url.searchParams.get('challenge');
      return reply({ attempts: [...attempts.values()].filter((a) => !challenge || a.challengeId === challenge) });
    }
    if (path === 'attempts' && method === 'POST') {
      const attempt = newAttempt({ challengeId: body.challengeId as string, mode: body.mode as Attempt['mode'], timeLimitMin: (body.timeLimitMin as number) ?? null });
      attempts.set(attempt.id, attempt);
      return reply({ attempt }, 201);
    }
    const m = /^attempts\/([^/]+)(\/submit)?$/.exec(path);
    const attempt = m && attempts.get(m[1]!);
    if (!attempt) return reply({ error: 'Attempt not found' }, 404);
    if (m[2] && method === 'POST') Object.assign(attempt, body, { status: 'submitted', submittedAt: new Date().toISOString() });
    else if (method === 'PATCH') Object.assign(attempt, body, { updatedAt: new Date().toISOString() });
    return reply({ attempt });
  });
  return { fetchMock, attempts, calls };
}

function newAttempt(over: Partial<Attempt>): Attempt {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    challengeId: CHALLENGE,
    mode: 'take-home',
    status: 'draft',
    startedAt: now,
    submittedAt: null,
    timeLimitMin: null,
    elapsedSec: 0,
    hintsRevealed: [],
    selfScores: {},
    reviewScore: null,
    updatedAt: now,
    sections: {},
    reflection: '',
    reviews: [],
    ...over,
  };
}

const renderAt = (path: string) => render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

// Whole-flow tests drive a real editor and wait on autosave and the timer; CI runners need more than the 5 s default.
describe('design challenge workspace', { timeout: 20_000 }, () => {
  // ProseMirror measures the selection when you type; jsdom has no layout, so give it empty rects.
  beforeAll(() => {
    const rect = () => new DOMRect(0, 0, 0, 0);
    const rects = () => Object.assign([] as DOMRect[], { item: () => null }) as unknown as DOMRectList;
    for (const proto of [Range.prototype, Element.prototype, Text.prototype] as Pick<Range, 'getClientRects' | 'getBoundingClientRect'>[]) {
      proto.getClientRects ??= rects;
      proto.getBoundingClientRect ??= rect;
    }
    document.elementFromPoint ??= () => null;
  });

  let api: ReturnType<typeof fakeApi>;
  beforeEach(() => {
    api = fakeApi();
    vi.stubGlobal('fetch', api.fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('starts a take-home attempt, autosaves answers and hints, and shows the reference solution only after submitting', async () => {
    const user = userEvent.setup();
    renderAt(`/challenges/${CHALLENGE}`);
    await user.type(await screen.findByLabelText('Passphrase'), 'open sesame{Enter}');

    await user.click(await screen.findByRole('radio', { name: 'Take-home' }));
    await user.click(await screen.findByRole('button', { name: 'Start take-home attempt' }));

    // The workspace opens on the first deliverable, without the reference solution anywhere on the page.
    expect(await screen.findByRole('heading', { level: 2, name: 'Golden paths' })).toBeInTheDocument();
    expect(screen.getByRole('timer', { name: 'Time spent' })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(SOLUTION_TEXT);
    const [attempt] = [...api.attempts.values()];
    expect(attempt).toMatchObject({ mode: 'take-home', timeLimitMin: null });

    // Answers save as you type.
    await user.type(screen.getByRole('textbox', { name: 'Your answer: Golden paths' }), 'Start from the ticket data');
    await waitFor(() => expect(attempt!.sections['golden-paths']).toContain('Start from the ticket data'), { timeout: 3000 });
    expect(await screen.findByText('All changes saved')).toBeInTheDocument();
    const deliverables = screen.getByRole('navigation', { name: 'Deliverables' });
    expect(within(deliverables).getByText('(answered)')).toBeInTheDocument();

    // Hints are revealed one at a time and recorded on the attempt.
    await user.click(screen.getByRole('button', { name: 'Reveal hint 1' }));
    expect(screen.getByText(/1,100 tickets a quarter is data/)).toBeInTheDocument();
    await waitFor(() => expect(attempt!.hintsRevealed).toEqual([0]), { timeout: 3000 });
    expect(screen.getByRole('button', { name: 'Reveal hint 2' })).toBeInTheDocument();

    // Move to the next deliverable.
    await user.click(screen.getByRole('button', { name: /Next: Portal and service catalogue/ }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Portal and service catalogue' })).toBeInTheDocument();

    // Submitting warns about unanswered deliverables, then shows the results with the reference solution.
    await user.click(screen.getAllByRole('button', { name: 'Submit' })[0]!);
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('4 of 5 deliverables have no answer yet.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Submit attempt' }));

    expect(await screen.findByRole('heading', { name: 'Your answers and the reference solution' })).toBeInTheDocument();
    expect(await screen.findByText(SOLUTION_TEXT)).toBeInTheDocument();
    expect(attempt!.status).toBe('submitted');
    expect(attempt!.sections['golden-paths']).toContain('Start from the ticket data');
    expect(api.calls.filter((c) => c.path.endsWith('/submit'))).toHaveLength(1);
  });

  it('shows Claude’s review of a reviewed attempt beside the self-scores', async () => {
    const user = userEvent.setup();
    const attempt = newAttempt({ status: 'reviewed', submittedAt: new Date().toISOString(), selfScores: { 'core-design': 2 }, reviewScore: 3 });
    attempt.reviews = [
      {
        id: crypto.randomUUID(),
        attemptId: attempt.id,
        reviewer: 'claude',
        scores: { 'core-design': { score: 3, comment: 'Two paths, well scoped.' }, 'trade-offs': { score: 3, comment: 'Build versus buy is argued.' } },
        summary: 'A solid, evidence-led platform plan.',
        strengths: ['Starts from the ticket data'],
        gaps: ['No plan for the legacy EC2 estate'],
        nextTopics: ['dora-metrics'],
        createdAt: new Date().toISOString(),
      },
    ];
    api.attempts.set(attempt.id, attempt);
    renderAt(`/challenges/${CHALLENGE}/attempts/${attempt.id}`);
    await user.type(await screen.findByLabelText('Passphrase'), 'open sesame{Enter}');

    const review = await screen.findByRole('region', { name: 'Claude’s review' });
    expect(within(review).getByText('A solid, evidence-led platform plan.')).toBeInTheDocument();
    const row = within(within(review).getByRole('region', { name: 'Scores by dimension' })).getByRole('row', { name: /Core design/ });
    expect(within(row).getByText('3/4')).toBeInTheDocument();
    expect(within(row).getByText('2/4')).toBeInTheDocument();
    expect(within(review).getByText('No plan for the legacy EC2 estate')).toBeInTheDocument();
    expect(within(review).getByRole('link', { name: 'DORA Metrics' })).toHaveAttribute('href', '/topics/dora-metrics');
  });

  it('submits a timed attempt by itself when time runs out', async () => {
    const user = userEvent.setup();
    // 45 minutes allowed, started 44 min 58 s ago: two seconds left.
    const attempt = newAttempt({ mode: 'timed', timeLimitMin: 45, startedAt: new Date(Date.now() - (45 * 60 - 2) * 1000).toISOString() });
    api.attempts.set(attempt.id, attempt);
    renderAt(`/challenges/${CHALLENGE}/attempts/${attempt.id}`);
    await user.type(await screen.findByLabelText('Passphrase'), 'open sesame{Enter}');

    expect(await screen.findByRole('timer', { name: 'Time left' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Your answers and the reference solution' }, { timeout: 5000 })).toBeInTheDocument();
    expect(attempt.status).toBe('submitted');
    expect(await screen.findByText('Time’s up: your attempt was submitted')).toBeInTheDocument();
  });
});
