import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/router';
import { NAV_LAYOUT_KEY } from '@/lib/navLayout';

const renderAt = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
};

const realMatchMedia = window.matchMedia;
/** Pretend the viewport is desktop width (≥ 1024 px) or not. */
function setDesktop(desktop: boolean) {
  window.matchMedia = (query: string) =>
    ({
      ...realMatchMedia(query),
      matches: desktop && query.includes('min-width: 1024px'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as MediaQueryList;
}

afterEach(() => {
  window.matchMedia = realMatchMedia;
  localStorage.clear();
  delete document.documentElement.dataset.nav;
});

describe('menu layout switch', () => {
  it('moves the desktop menu from the sidebar to a top bar and back, and remembers it', async () => {
    setDesktop(true);
    const user = userEvent.setup();
    renderAt('/');
    expect(await screen.findByRole('complementary', { name: 'Site navigation' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Move menu to the top' }));
    expect(screen.queryByRole('complementary', { name: 'Site navigation' })).not.toBeInTheDocument();
    const bar = screen.getByRole('navigation', { name: 'Main' });
    expect(within(bar).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/');
    expect(within(bar).getByRole('button', { name: 'Topics' })).toHaveAttribute('aria-expanded', 'false');
    expect(localStorage.getItem(NAV_LAYOUT_KEY)).toBe('top');
    expect(document.documentElement.dataset.nav).toBe('top');

    await user.click(screen.getByRole('button', { name: 'Move menu to the side' }));
    expect(screen.getByRole('complementary', { name: 'Site navigation' })).toBeInTheDocument();
    expect(localStorage.getItem(NAV_LAYOUT_KEY)).toBe('side');
  });

  it('keeps the drawer and bottom tabs below desktop width, whatever the setting', async () => {
    setDesktop(false);
    localStorage.setItem(NAV_LAYOUT_KEY, 'top');
    renderAt('/');
    expect(await screen.findByRole('navigation', { name: 'Quick' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Site navigation', hidden: true })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Topics' })).not.toBeInTheDocument();
  });

  it('can be chosen in Settings', async () => {
    setDesktop(true);
    const user = userEvent.setup();
    renderAt('/settings');
    await user.click(await screen.findByRole('radio', { name: 'Top bar' }));
    expect(screen.queryByRole('complementary', { name: 'Site navigation' })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Top bar' })).toBeChecked();
    expect(localStorage.getItem(NAV_LAYOUT_KEY)).toBe('top');
  });
});

describe('top bar', () => {
  beforeEach(() => {
    setDesktop(true);
    localStorage.setItem(NAV_LAYOUT_KEY, 'top');
  });

  it('opens the Topics panel, switches group, and closes on Escape', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const trigger = await screen.findByRole('button', { name: 'Topics' });
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('button', { name: /^Data\b/ }));
    expect(screen.getByRole('button', { name: /^Data\b/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: /^Caching/ })).toHaveAttribute('href', '/topics/caching');

    await user.keyboard('{Escape}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });

  it('opens on ArrowDown, moves with the arrow keys, and closes after choosing a topic', async () => {
    const user = userEvent.setup();
    const router = renderAt('/');
    const trigger = await screen.findByRole('button', { name: 'Topics' });
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    const groupsList = screen.getByRole('list', { name: 'Topic groups' });
    const groupButtons = within(groupsList).getAllByRole('button');
    expect(groupButtons[0]).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(groupButtons[1]).toHaveFocus();
    expect(groupButtons[1]).toHaveAttribute('aria-pressed', 'true');

    await user.keyboard('{ArrowRight}{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/topics\/.+/));
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('starts the Topics panel on the group of the topic being read', async () => {
    const user = userEvent.setup();
    renderAt('/topics/caching');
    await user.click(await screen.findByRole('button', { name: 'Topics' }));
    expect(screen.getByRole('button', { name: /^Data\b/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: /^Caching/ })).toHaveAttribute('aria-current', 'page');
  });

  it('lists Library pages and closes on a click outside', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const trigger = await screen.findByRole('button', { name: 'Library' });
    await user.click(trigger);
    for (const [name, href] of [
      ['Glossary', '/glossary'],
      ['Bookmarks', '/bookmarks'],
      ['Notes', '/notes'],
      ['Content summary', '/summary'],
    ])
      expect(screen.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveAttribute('href', href);

    await user.click(document.querySelector('main')!);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});
