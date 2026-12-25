import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Menu, MenuLine } from '@grocery-planner/shared';
import { invalidationKey } from '@/shared/api/query-keys';
import { apiError, json } from '@/test-support/api-responses';
import { menu, menuLine, openShoppingList, shownGroups } from '@/test-support/shopping-list';

const kilogramPack = { amount: 1, unit: 'kg' } as const;

// The worked example of US-08, in the alphabetical order of the server.
const example: Array<MenuLine> = [
  menuLine(1, 'Eggs', { pcs: 3 }),
  menuLine(2, 'Milk', { ml: 750 }),
  menuLine(3, 'Pizza flour', { g: 750 }, { pack: kilogramPack, brandNote: 'Caputo, blue pack' }),
  menuLine(4, 'Regular flour', { g: 450 }, { pack: kilogramPack }),
  menuLine(5, 'Salt', {}, { group: { kind: 'any' } }),
  menuLine(6, 'Tomatoes', { g: 1200 }, { group: { kind: 'fresh' } }),
];

let menus: Array<Menu> = [];
let lines: Array<MenuLine> = [];
let client: Awaited<ReturnType<typeof openShoppingList>>['client'];

beforeEach(() => {
  menus = [menu];
  lines = example;
  vi.stubGlobal('fetch', async (path: string) => {
    if (path === '/api/recipes' || path === '/api/stores') {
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
  const opened = await openShoppingList();
  client = opened.client;
  return opened.router;
};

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
    lines = [menuLine(1, 'Flour', { g: 200, pcs: 2 }, { pack: kilogramPack })];

    await openList();

    expect(screen.getByText('200 g + 2 pcs (1 × 1 kg)')).toBeTruthy();
  });

  it('shows no packs when no amount fits the pack', async () => {
    lines = [menuLine(1, 'Flour', { pcs: 2 }, { pack: kilogramPack })];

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
    lines = [menuLine(1, 'Buckwheat', { g: 100 })];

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
