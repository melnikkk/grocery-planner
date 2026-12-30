import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuOverview } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { routes } from '@/app/routes';
import { SessionContext } from '@/auth/session-context';
import { readLastListMenu, writeLastListMenu } from '@/features/menus/list-menu/last-list-menu';
import { queryKeys } from '@/shared/api/query-keys';
import { apiError, json } from '@/test-support/api-responses';
import { emptyOverview } from '@/test-support/menu-server';
import { session } from '@/test-support/session';

const menuOf = (id: string, day: string, ended = false): MenuOverview => ({
  id,
  startDate: day,
  endDate: day,
  ended,
  current: false,
  ...emptyOverview,
});

const later = menuOf('11111111-1111-4111-8111-111111111111', '2027-02-02');
const sooner = menuOf('22222222-2222-4222-8222-222222222222', '2027-01-01');
const past = menuOf('33333333-3333-4333-8333-333333333333', '2026-03-03', true);

let menus: Array<MenuOverview> = [];
let client: ReturnType<typeof createQueryClient>;
let menusArrive: Promise<void>;

beforeEach(() => {
  menus = [later, sooner, past];
  menusArrive = Promise.resolve();
  vi.stubGlobal('fetch', async (path: string) => {
    if (path === '/api/menus') {
      await menusArrive;
      return json(200, menus);
    }
    if (path === '/api/stores' || path.endsWith('/list')) {
      return json(200, []);
    }
    const found = menus.find(({ id }) => path === `/api/menus/${id}`);
    return found === undefined ? apiError(404, 'NOT_FOUND') : json(200, { ...found, dishes: [] });
  });
});

const renderAt = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <SessionContext value={session}>
        <RouterProvider router={router} />
      </SessionContext>
    </QueryClientProvider>,
  );
  return router;
};

const openList = async (menu: MenuOverview, search = '') => {
  const router = renderAt(`/shopping/${menu.id}${search}`);
  await screen.findByRole('textbox', { name: 'Add to the list' });
  return router;
};

const heading = () => screen.getByRole('heading', { level: 1 });

const openSwitcher = async () => {
  fireEvent.click(within(heading()).getByRole('button'));
  const dialog = within(screen.getByRole('dialog', { name: 'Choose a menu' }));
  await dialog.findAllByRole('link');
  return dialog;
};

describe('the Shopping tab', () => {
  it.each([
    ['the list used last', later.id, later],
    ['the menu that starts first, after the last used one ended', past.id, sooner],
  ])('opens %s, in place of itself', async (_name, lastUsedId, expected) => {
    writeLastListMenu(lastUsedId);

    const router = renderAt('/shopping');

    await waitFor(() => expect(router.state.location.pathname).toBe(`/shopping/${expected.id}`));
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('opens a list from the cached menus without waiting for the server', async () => {
    writeLastListMenu(later.id);
    menusArrive = new Promise(() => undefined);
    const router = renderAt('/recipes');
    client.setQueryData(queryKeys.menuList, [later, sooner]);

    await act(() => router.navigate('/shopping'));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/shopping/${later.id}`));
  });

  it('leads on from a cached menu that was deleted, once the menus are refreshed', async () => {
    writeLastListMenu(later.id);
    const answer = Promise.withResolvers<void>();
    menusArrive = answer.promise;
    menus = [sooner];
    const router = renderAt('/recipes');
    client.setQueryData(queryKeys.menuList, [later, sooner]);

    await act(() => router.navigate('/shopping'));
    expect((await screen.findByRole('alert')).textContent).toBe('This menu does not exist.');
    await act(async () => answer.resolve());
    await waitFor(() => expect(client.getQueryData(queryKeys.menuList)).toEqual([sooner]));
    fireEvent.click(screen.getByRole('link', { name: 'Go to the current list' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/shopping/${sooner.id}`));
  });

  it('offers to add a menu when there is none', async () => {
    menus = [];

    renderAt('/shopping');

    expect(await screen.findByText('No menus yet. Add one to get its shopping list.')).toBeTruthy();
    expect(heading().textContent).toBe('Shopping');
    expect(screen.getByRole('link', { name: 'Add menu' }).getAttribute('href')).toBe('/menus/new');
  });
});

describe('the shopping list page', () => {
  it('is headed by the dates, on the Shopping tab, and remembers the menu', async () => {
    await openList(later);

    expect(heading().textContent).toBe('2 Feb');
    expect(document.title).toBe('2 Feb 2027 | Grocery Planner');
    expect(screen.getByRole('link', { name: 'Shopping' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(screen.getByRole('link', { name: 'Open Home' })).toBeTruthy();
    await waitFor(() => expect(readLastListMenu()).toBe(later.id));
  });

  it('does not remember an ended menu', async () => {
    writeLastListMenu(sooner.id);

    await openList(past);

    expect(readLastListMenu()).toBe(sooner.id);
  });

  it('switches to another menu without the store filter, and keeps the focus', async () => {
    const router = await openList(later, '?group=any');
    const dialog = await openSwitcher();
    const links = dialog.getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('aria-current')])).toEqual([
      ['2 Feb 2027', 'page'],
      ['1 Jan 2027', null],
      [expect.stringMatching(/^3 Mar 2026$/), null],
    ]);

    fireEvent.click(dialog.getByRole('link', { name: '1 Jan 2027' }));

    await waitFor(() => expect(heading().textContent).toBe('1 Jan'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.pathname).toBe(`/shopping/${sooner.id}`);
    expect(router.state.location.search).toBe('');
    expect(document.activeElement).not.toBe(document.body);
    await waitFor(() => expect(readLastListMenu()).toBe(sooner.id));
  });

  it('closes the switcher on Cancel', async () => {
    await openList(later);
    const dialog = await openSwitcher();

    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says when the menu does not exist, and leads to the current list', async () => {
    menus = [sooner];
    const router = renderAt(`/shopping/${later.id}`);

    expect((await screen.findByRole('alert')).textContent).toBe('This menu does not exist.');
    expect(heading().textContent).toBe('Menu not found');
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'Go to the current list' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/shopping/${sooner.id}`));
  });

  it('says so too when someone else deletes the menu while its list is open', async () => {
    await openList(later);
    await openSwitcher();
    menus = [sooner];

    await act(() => client.invalidateQueries({ queryKey: queryKeys.topic('menus') }));

    expect((await screen.findByRole('alert')).textContent).toBe('This menu does not exist.');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(heading());
  });
});
