import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../error-boundary';
import { routes } from '../routes';

const renderAt = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

describe('routing', () => {
  it('redirects / to the menus tab', async () => {
    renderAt('/');

    expect(await screen.findByRole('heading', { name: 'Menus' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Menus' }).getAttribute('aria-current')).toBe('page');
  });

  it('marks only the current tab and links all three', async () => {
    renderAt('/recipes');

    const nav = await screen.findByRole('navigation', { name: 'Main' });
    const links = nav.querySelectorAll('a');
    expect(Array.from(links, (link) => link.textContent)).toEqual([
      'Menus',
      'Recipes',
      'Household',
    ]);
    expect(Array.from(links, (link) => link.getAttribute('aria-current'))).toEqual([
      null,
      'page',
      null,
    ]);
  });

  it('shows the not-found page inside the app for unknown paths', async () => {
    renderAt('/nope');

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
  });
});

const Broken = (): never => {
  throw new Error('secret internal detail');
};

describe('error handling', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a message and reload button without details when rendering fails', () => {
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert').textContent).not.toContain('secret internal detail');
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
  });

  it('catches render errors thrown inside a route', async () => {
    const router = createMemoryRouter(
      [{ path: '/', element: <Broken />, errorElement: routes[0]?.errorElement }],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);

    expect(await screen.findByRole('button', { name: 'Reload' })).toBeTruthy();
  });
});
