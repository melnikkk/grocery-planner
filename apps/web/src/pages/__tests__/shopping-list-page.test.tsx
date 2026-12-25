import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ListLine, Menu } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { invalidationKey } from '@/shared/api/query-keys';
import { apiError, json } from '@/test-support/api-responses';
import { MenuPage } from '../menu-page';
import { ShoppingListPage } from '../shopping-list-page';

const menu: Menu = {
  id: '55555555-5555-4555-8555-555555555555',
  startDate: '2026-12-24',
  endDate: '2026-12-31',
  dishes: [],
};

const storeA: ListLine['group'] = {
  kind: 'store',
  store: { id: '11111111-1111-4111-8111-111111111111', name: 'Store A' },
};

const line = (
  number: number,
  name: string,
  need: Partial<ListLine['need']>,
  overrides: Partial<ListLine> = {},
): ListLine => ({
  id: `22222222-2222-4222-8222-22222222222${number}`,
  name,
  brandNote: null,
  pack: null,
  need: { g: null, ml: null, pcs: null, ...need },
  group: storeA,
  ...overrides,
});

const kilogramPack = { amount: 1, unit: 'kg' } as const;

// The worked example of US-08, in the alphabetical order of the server.
const example: Array<ListLine> = [
  line(1, 'Eggs', { pcs: 3 }),
  line(2, 'Milk', { ml: 750 }),
  line(3, 'Pizza flour', { g: 750 }, { pack: kilogramPack, brandNote: 'Caputo, blue pack' }),
  line(4, 'Regular flour', { g: 450 }, { pack: kilogramPack }),
  line(5, 'Salt', {}, { group: { kind: 'any' } }),
  line(6, 'Tomatoes', { g: 1200 }, { group: { kind: 'fresh' } }),
];

let menus: Array<Menu> = [];
let lines: Array<ListLine> = [];
let client: ReturnType<typeof createQueryClient>;

beforeEach(() => {
  menus = [menu];
  lines = example;
  vi.stubGlobal('fetch', async (path: string) => {
    if (path === '/api/recipes') {
      return json(200, []);
    }
    const found = menus.find(({ id }) => path.startsWith(`/api/menus/${id}`));
    if (found === undefined) {
      return apiError(404, 'NOT_FOUND');
    }
    return json(200, path.endsWith('/list') ? lines : found);
  });
});

const openList = async () => {
  const router = createMemoryRouter(
    [
      { path: '/menus/:id', element: <MenuPage /> },
      { path: '/menus/:id/list', element: <ShoppingListPage /> },
    ],
    { initialEntries: [`/menus/${menu.id}/list`] },
  );
  client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  await waitFor(() => expect(screen.queryByText(/^Loading/)).toBeNull());
  return router;
};

const shownGroups = () =>
  screen.getAllByRole('region').map((region) => [
    within(region).getByRole('heading', { level: 2 }).textContent,
    within(region)
      .getAllByRole('listitem')
      .map((item) => Array.from(item.children, (child) => child.textContent)),
  ]);

const currentView = () =>
  within(screen.getByRole('navigation', { name: 'Menu views' }))
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent);

describe('the shopping list of a menu', () => {
  it('shows the worked example of US-08 by group', async () => {
    await openList();

    expect(shownGroups()).toEqual([
      [
        'Store A',
        [
          ['Eggs', '3 pcs'],
          ['Milk', '750 ml'],
          ['Pizza flour', '750 g (1 × 1 kg)', 'Caputo, blue pack'],
          ['Regular flour', '450 g (1 × 1 kg)'],
        ],
      ],
      ['Buy fresh', [['Tomatoes', '1.2 kg']]],
      ['Any store', [['Salt']]],
    ]);
  });

  it('shows separate amounts of incompatible units, and packs only for the fitting one', async () => {
    lines = [line(1, 'Flour', { g: 200, pcs: 2 }, { pack: kilogramPack })];

    await openList();

    expect(screen.getByText('200 g + 2 pcs (1 × 1 kg)')).toBeTruthy();
  });

  it('shows no packs when no amount fits the pack', async () => {
    lines = [line(1, 'Flour', { pcs: 2 }, { pack: kilogramPack })];

    await openList();

    expect(screen.getByText('2 pcs')).toBeTruthy();
  });

  it('says that it fills from the dishes, and links to them', async () => {
    lines = [];

    await openList();

    expect(screen.getByText(/fills from the menu’s dishes/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to the dishes' }).getAttribute('href')).toBe(
      `/menus/${menu.id}`,
    );
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('shares the title and back link with the dishes, and marks the open view', async () => {
    await openList();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('24 Dec 2026 – 31 Dec 2026');
    expect(screen.getByRole('link', { name: 'Back to menus' })).toBeTruthy();
    expect(currentView()).toEqual(['Shopping list']);

    fireEvent.click(screen.getByRole('link', { name: 'Dishes' }));

    expect(await screen.findByRole('button', { name: 'Add dish' })).toBeTruthy();
    expect(currentView()).toEqual(['Dishes']);
  });

  it('refetches on a live update of this list', async () => {
    await openList();
    lines = [line(1, 'Buckwheat', { g: 100 })];

    await act(() =>
      client.invalidateQueries({ queryKey: invalidationKey({ topic: 'list', menuId: menu.id }) }),
    );

    expect(await screen.findByText('Buckwheat')).toBeTruthy();
    expect(screen.queryByText('Eggs')).toBeNull();
  });

  it('says when the menu does not exist', async () => {
    menus = [];

    await openList();

    expect((await screen.findByRole('alert')).textContent).toBe('This menu does not exist.');
    expect(screen.getByRole('heading', { name: 'Menu not found' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Menu views' })).toBeNull();
  });
});
