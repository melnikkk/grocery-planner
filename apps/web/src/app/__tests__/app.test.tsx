import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuOverview } from '@grocery-planner/shared';
import { SessionContext } from '@/auth/session-context';
import { apiError, json } from '@/test-support/api-responses';
import { emptyOverview } from '@/test-support/menu-server';
import { session } from '@/test-support/session';
import { ErrorBoundary } from '../error-boundary';
import { ThemeProvider } from '../theme-provider';
import { createQueryClient } from '../query-client';
import { routes } from '../routes';

const renderAt = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <ThemeProvider>
      <QueryClientProvider client={createQueryClient()}>
        <SessionContext value={session}>
          <RouterProvider router={router} />
        </SessionContext>
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return router;
};

const menuOf = (id: string, current: boolean): MenuOverview => ({
  id,
  startDate: '2026-12-24',
  endDate: '2026-12-31',
  ended: false,
  current,
  ...emptyOverview,
});

const upcoming = menuOf('11111111-1111-4111-8111-111111111111', false);
const newest = menuOf('22222222-2222-4222-8222-222222222222', true);
const older = menuOf('33333333-3333-4333-8333-333333333333', true);

const openStart = (answerMenus: () => Response) => {
  vi.stubGlobal('fetch', async (path: string) =>
    path === '/api/menus' ? answerMenus() : json(200, []),
  );
  const router = createMemoryRouter(routes, { initialEntries: ['/'] });
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  render(
    <QueryClientProvider client={client}>
      <SessionContext value={session}>
        <RouterProvider router={router} />
      </SessionContext>
    </QueryClientProvider>,
  );
  return router;
};

describe('the start page', () => {
  it('opens the first current menu of the list', async () => {
    const router = openStart(() => json(200, [upcoming, newest, older]));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/menus/${newest.id}`));
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('opens the menus tab without a current menu', async () => {
    const router = openStart(() => json(200, [upcoming]));

    expect(await screen.findByRole('heading', { name: 'Menus' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/menus');
    expect(screen.getByRole('link', { name: 'Menus' }).getAttribute('aria-current')).toBe('page');
  });

  it('offers a retry and the tabs when the menus cannot be loaded', async () => {
    let answer = apiError(400, 'VALIDATION_ERROR');
    const router = openStart(() => answer);
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();

    answer = json(200, [newest]);
    fireEvent.click(retry);

    await waitFor(() => expect(router.state.location.pathname).toBe(`/menus/${newest.id}`));
  });
});

describe('routing', () => {
  it('marks only the current tab and links all four', async () => {
    renderAt('/recipes');

    const nav = await screen.findByRole('navigation', { name: 'Main' });
    const links = nav.querySelectorAll('a');
    expect(Array.from(links, (link) => link.textContent)).toEqual([
      'Menus',
      'Shopping',
      'Recipes',
      'Products',
    ]);
    expect(Array.from(links, (link) => link.getAttribute('aria-current'))).toEqual([
      null,
      null,
      'page',
      null,
    ]);
  });

  it.each(['/menus', '/recipes', '/products'])(
    'opens the household from its circle on %s',
    async (path) => {
      vi.stubGlobal('fetch', async () => json(200, []));
      const router = renderAt(path);

      fireEvent.click(await screen.findByRole('link', { name: 'Open Home' }));

      expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeTruthy();
      expect(router.state.location.pathname).toBe('/household');
    },
  );

  it('goes from the products to the stores and back', async () => {
    vi.stubGlobal('fetch', async () => json(200, []));
    const router = renderAt('/products');

    fireEvent.click(await screen.findByRole('link', { name: 'Edit stores' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Stores' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/products/stores');
    expect(document.title).toBe('Stores | Grocery Planner');

    fireEvent.click(screen.getByRole('link', { name: 'Back to products' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Products' })).toBeTruthy();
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
