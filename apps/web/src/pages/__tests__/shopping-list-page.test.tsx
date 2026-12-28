import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Menu, ProductLine } from '@grocery-planner/shared';
import { emptyOverview } from '@/test-support/menu-server';
import { apiError, json } from '@/test-support/api-responses';
import { receiveEvent } from '@/test-support/receive-event';
import { menu, productLine, openShoppingList, shownGroups } from '@/test-support/shopping-list';

const kilogramPack = { amount: 1, unit: 'kg' } as const;

// The worked example of US-08, in the alphabetical order of the server.
const example: Array<ProductLine> = [
  productLine(1, 'Eggs', { pcs: 3 }),
  productLine(2, 'Milk', { ml: 750 }),
  productLine(3, 'Pizza flour', { g: 750 }, { pack: kilogramPack, brandNote: 'Caputo, blue pack' }),
  productLine(4, 'Regular flour', { g: 450 }, { pack: kilogramPack }),
  productLine(5, 'Salt', {}, { group: { kind: 'any' } }),
  productLine(6, 'Tomatoes', { g: 1200 }, { group: { kind: 'fresh' } }),
];

let menus: Array<Menu> = [];
let lines: Array<ProductLine> = [];
let client: Awaited<ReturnType<typeof openShoppingList>>['client'];

beforeEach(() => {
  menus = [menu];
  lines = example;
  vi.stubGlobal('fetch', async (path: string) => {
    if (['/api/recipes', '/api/stores', '/api/people'].includes(path)) {
      return json(200, []);
    }
    if (path === '/api/menus') {
      return json(
        200,
        menus.map((item) => ({ ...item, ...emptyOverview })),
      );
    }
    const found = menus.find(({ id }) => path.startsWith(`/api/menus/${id}`));
    if (found === undefined) {
      return apiError(404, 'NOT_FOUND');
    }
    return json(200, path.endsWith('/list') ? lines : found);
  });
});

const openList = async () => {
  ({ client } = await openShoppingList());
};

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
    lines = [productLine(1, 'Flour', { g: 200, pcs: 2 }, { pack: kilogramPack })];

    await openList();

    expect(screen.getByText('200 g + 2 pcs (1 × 1 kg)')).toBeTruthy();
  });

  it('shows no packs when no amount fits the pack', async () => {
    lines = [productLine(1, 'Flour', { pcs: 2 }, { pack: kilogramPack })];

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

  it('refetches on a live update of this list', async () => {
    await openList();
    lines = [productLine(1, 'Buckwheat', { g: 100 })];

    await receiveEvent(client, { topic: 'list', menuId: menu.id });

    expect(await screen.findByText('Buckwheat')).toBeTruthy();
    expect(screen.queryByText('Eggs')).toBeNull();
  });
});
