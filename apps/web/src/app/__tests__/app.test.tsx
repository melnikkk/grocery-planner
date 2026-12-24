import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeResponse } from '@grocery-planner/shared';
import { SessionContext } from '@/auth/session-context';
import { ErrorBoundary } from '../error-boundary';
import { createQueryClient } from '../query-client';
import { routes } from '../routes';

const me: MeResponse = {
  user: {
    id: '3f9d7c1e-3c33-4b8b-8f0a-0d1c2b3a4e5f',
    email: 'ana@example.com',
    displayName: 'Ana',
  },
  household: { id: '6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', name: 'Home', timeZone: 'UTC' },
  members: [],
};

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
    </QueryClientProvider>,
  );

describe('routing', () => {
  it('redirects / to the household tab', async () => {
    render(
      <QueryClientProvider client={createQueryClient()}>
        <SessionContext value={{ me, signOut: () => Promise.resolve() }}>
          <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/'] })} />
        </SessionContext>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'Household' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Household' }).getAttribute('aria-current')).toBe(
      'page',
    );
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
