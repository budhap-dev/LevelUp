import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '@/app/router';
import { challenges, getTopicMeta, paths } from '@/lib/content';
import { challengePaths, pathCapstones, pathProgress } from '@/lib/paths';
import { PROGRESS_STORAGE_KEY } from '@/lib/progress/local-storage-store';
import { emptyProgress, type TopicProgress } from '@/lib/progress/types';

const renderAt = (path: string) => render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
const learned = (): TopicProgress => ({ state: 'learned', updatedAt: '2026-11-01T00:00:00.000Z' });

function seedLearned(...ids: string[]) {
  const data = emptyProgress();
  for (const id of ids) data.topics[id] = learned();
  localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(data));
}

beforeEach(() => localStorage.clear());

const staff = paths.find((p) => p.id === 'senior-to-staff')!;
// Derived from the path data so that adding or reordering steps doesn't break these tests.
const requiredSteps = staff.steps.filter((s) => !s.optional);
const secondRequired = getTopicMeta(requiredSteps[1]!.topicId)!;

describe('pathProgress', () => {
  it('counts only required steps and picks the first unlearned required step as next', () => {
    const pp = pathProgress(staff, { 'system-design': learned(), 'llms-rag-agents': learned() });
    expect(requiredSteps[0]!.topicId).toBe('system-design');
    expect(pp.required).toBe(requiredSteps.length);
    expect(pp.learned).toBe(1); // the optional LLM step doesn't count
    expect(pp.next?.meta.id).toBe(secondRequired.id);
  });

  it('reports a path complete once every required step is learned', () => {
    const all = Object.fromEntries(staff.steps.filter((s) => !s.optional).map((s) => [s.topicId, learned()]));
    const pp = pathProgress(staff, all);
    expect(pp.learned).toBe(pp.required);
    // only optional steps are left, so "next" is the first of them
    expect(pp.next?.meta.id).toBe(staff.steps.find((s) => s.optional)?.topicId);
  });
});

describe('learning paths UI', () => {
  it('lists every path with its progress', async () => {
    seedLearned('system-design');
    renderAt('/paths');
    expect(await screen.findByRole('heading', { level: 1, name: 'Learning paths' })).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getAllByRole('heading', { level: 2 })).toHaveLength(paths.length);
    expect(screen.getByRole('progressbar', { name: `${staff.title}: steps learned` })).toHaveAttribute('aria-valuenow', '1');
  });

  it('shows a path’s ordered steps and links to the next one', async () => {
    seedLearned('system-design');
    renderAt('/paths/senior-to-staff');
    expect(await screen.findByRole('heading', { level: 1, name: staff.title })).toBeInTheDocument();
    const steps = within(screen.getByRole('list', { name: 'Steps' })).getAllByRole('listitem');
    expect(steps).toHaveLength(staff.steps.length);
    expect(screen.getByRole('link', { name: `Continue with ${secondRequired.title}` })).toHaveAttribute('href', `/topics/${secondRequired.id}`);
    expect(within(steps[staff.steps.indexOf(requiredSteps[1]!)]!).getByRole('link')).toHaveAttribute('aria-current', 'step');
    expect(within(steps.at(-1)!).getByText('Optional')).toBeInTheDocument();
  });

  it('returns not found for an unknown path', async () => {
    renderAt('/paths/nope');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('shows path progress on the dashboard', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'Learning paths' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: new RegExp(staff.title) })).toHaveAttribute('href', '/paths/senior-to-staff');
  });
});

describe('capstone challenges', () => {
  const [firstCap, secondCap] = pathCapstones(staff);

  it('gives every path capstones that list the path themselves', () => {
    for (const p of paths) {
      const caps = pathCapstones(p);
      expect(caps.length, p.id).toBeGreaterThan(0);
      for (const c of caps) expect(c.meta.paths, `${c.meta.id} on ${p.id}`).toContain(p.id);
    }
  });

  it('lists a challenge’s paths with the ones it caps off first', () => {
    const fits = challengePaths(firstCap!.meta);
    expect(fits.map((f) => f.path.id)).toEqual(expect.arrayContaining(firstCap!.meta.paths));
    expect(fits[0]).toMatchObject({ path: { id: 'senior-to-staff' }, capstone: true });
    const notCapstone = challenges.find((c) => c.paths.length && !paths.some((p) => p.capstones.some((x) => x.challengeId === c.id)))!;
    expect(challengePaths(notCapstone).every((f) => !f.capstone)).toBe(true);
  });

  describe('on the path page', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('shows capstones after the steps, with attempt progress from the server', async () => {
      const reply = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)));
      vi.stubGlobal(
        'fetch',
        vi.fn((input: RequestInfo | URL) => {
          const path = new URL(String(input), 'https://levelup.test').pathname;
          if (path === '/api/session') return reply({ authenticated: true });
          if (path === '/api/attempts')
            return reply({ attempts: [{ id: 'a1', challengeId: firstCap!.meta.id, mode: 'timed', status: 'reviewed', reviewScore: 3, selfScores: {} }] });
          return Promise.resolve(new Response('{}', { status: 404 }));
        }),
      );
      renderAt('/paths/senior-to-staff');
      expect(await screen.findByRole('heading', { level: 2, name: 'Capstone challenges' })).toBeInTheDocument();
      const cards = within(screen.getByRole('list', { name: 'Capstone challenges' })).getAllByRole('listitem');
      expect(cards).toHaveLength(staff.capstones.length);
      expect(within(cards[0]!).getByRole('link')).toHaveAttribute('href', `/challenges/${firstCap!.meta.id}`);
      expect(within(cards[1]!).getByRole('link')).toHaveAttribute('href', `/challenges/${secondCap!.meta.id}`);
      expect(await within(cards[0]!).findByText('Best review 3/4')).toBeInTheDocument();
      expect(within(cards[1]!).queryByText(/Best review|submitted|In progress/)).toBeNull();
    });

    it('points a finished path at its capstones', async () => {
      // The banner shows once nothing is left, optional steps included.
      seedLearned(...staff.steps.map((s) => s.topicId));
      renderAt('/paths/senior-to-staff');
      expect(await screen.findByRole('heading', { name: 'Path complete' })).toBeInTheDocument();
      expect(screen.getByText(/Put it into practice with a capstone challenge below/)).toBeInTheDocument();
    });
  });
});
