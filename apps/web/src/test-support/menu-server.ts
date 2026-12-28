import { vi } from 'vitest';
import type { Menu, MenuDish, MenuOverview, RecipeOverview } from '@grocery-planner/shared';
import { apiError, json } from './api-responses';
import type { Write } from './list-server';

export const pizza: RecipeOverview = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Pizza',
  portions: 4,
  productIds: [
    '66666666-6666-4666-8666-666666666661',
    '66666666-6666-4666-8666-666666666662',
    '66666666-6666-4666-8666-666666666663',
  ],
};
export const soup: RecipeOverview = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Soup',
  portions: 2,
  productIds: ['66666666-6666-4666-8666-666666666664'],
};

export const pizzaDish: MenuDish = {
  id: '33333333-3333-4333-8333-333333333333',
  recipe: { id: pizza.id, name: pizza.name, deleted: false, productIds: pizza.productIds },
  portions: 4,
  day: null,
};
export const soupDish: MenuDish = {
  id: '44444444-4444-4444-8444-444444444444',
  recipe: { id: soup.id, name: soup.name, deleted: false, productIds: soup.productIds },
  portions: 1,
  day: null,
};

export const christmas: Menu = {
  id: '55555555-5555-4555-8555-555555555555',
  startDate: '2026-12-24',
  endDate: '2027-01-03',
  ended: false,
  current: false,
  dishes: [pizzaDish, soupDish],
};

// What the list of menus adds to a menu without dishes or lines.
export const emptyOverview = { dishNames: [], shopping: { taken: 0, open: 0 } };

interface MenuServer {
  menus: Array<Menu>;
  // By menu; a menu without an entry has no lines.
  shopping: Map<string, MenuOverview['shopping']>;
  recipes: Array<RecipeOverview>;
  answerPeople: () => Response;
  writes: Array<Write>;
  answerList: () => Response | Promise<Response>;
  answerWrite: () => Response | Promise<Response>;
}

export const menuServer: MenuServer = {
  menus: [],
  shopping: new Map(),
  recipes: [],
  answerPeople: () => json(200, []),
  writes: [],
  answerList: () => json(200, []),
  answerWrite: () => apiError(500, 'INTERNAL_ERROR'),
};

// Starts without menus. Writes fail unless the test says otherwise.
export const serveMenus = (): void => {
  menuServer.menus = [];
  menuServer.shopping = new Map();
  menuServer.recipes = [pizza, soup];
  menuServer.answerPeople = () => json(200, []);
  menuServer.writes = [];
  menuServer.answerList = () => json(200, []);
  menuServer.answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method !== 'GET') {
      menuServer.writes.push({
        request: `${init.method} ${path}`,
        body: init.body ? JSON.parse(await new Response(init.body).text()) : undefined,
      });
      return menuServer.answerWrite();
    }
    if (path === '/api/recipes') {
      return json(200, menuServer.recipes);
    }
    if (path === '/api/people') {
      return menuServer.answerPeople();
    }
    if (path === '/api/menus') {
      return json(
        200,
        menuServer.menus.map(({ dishes, ...summary }) => ({
          ...summary,
          dishNames: dishes.map(({ recipe }) => recipe.name),
          shopping: menuServer.shopping.get(summary.id) ?? emptyOverview.shopping,
        })),
      );
    }
    if (path.endsWith('/list')) {
      return menuServer.answerList();
    }
    const found = menuServer.menus.find((menu) => path === `/api/menus/${menu.id}`);
    return found === undefined ? apiError(404, 'NOT_FOUND') : json(200, found);
  });
};

export const withDishes = (dishes: Array<MenuDish>): void => {
  menuServer.menus = [{ ...christmas, dishes }];
};
