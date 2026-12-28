import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  demoUser,
  menuDishSchema,
  menuOverviewSchema,
  menuSchema,
  recipeSchema,
  type Menu,
  type MenuDish,
  type Product,
  type Recipe,
} from '@grocery-planner/shared';
import { households, menuDishes, menus } from '../../src/db/schema';
import { seedDevelopmentData } from '../../src/db/seed';
import { createEventBus } from '../../src/platform/event-bus';
import { resetAuthTables } from '../support/auth-flow';
import {
  benEmail,
  changedFrame,
  cleoEmail,
  codeOf,
  deleteThrough,
  signInAs,
  unknownId,
  watchEvents,
  type Agent,
} from '../support/household-session';
import { addedMenuId, dayIn, linesOf } from '../support/menus';
import { addedProduct, removeStarterProducts } from '../support/products';
import { collectInSequence } from '../support/sequence';
import { createTestApp } from '../support/test-app';

const events = createEventBus();
const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  events,
});

let ana: Agent;
let flour: Product;
let pizza: Recipe;

const recipeInput = (product: Product, overrides: Record<string, unknown> = {}) => ({
  name: 'Pizza',
  portions: 4,
  sourceUrl: null,
  note: null,
  ingredients: [{ productId: product.id, quantity: null }],
  ...overrides,
});

const addedRecipe = async (
  agent: Agent,
  product: Product,
  overrides?: Record<string, unknown>,
): Promise<Recipe> =>
  recipeSchema.parse((await agent.post('/api/recipes').send(recipeInput(product, overrides))).body);

const addMenu = (agent: Agent, startDate = '2098-12-24', endDate = '2098-12-31') =>
  agent.post('/api/menus').send({ startDate, endDate });

const addedMenu = async (agent: Agent, startDate?: string, endDate?: string): Promise<Menu> =>
  menuSchema.parse((await addMenu(agent, startDate, endDate)).body);

const menusOf = async (agent: Agent) =>
  menuOverviewSchema.array().parse((await agent.get('/api/menus')).body);

const menuOf = async (agent: Agent, id: string): Promise<Menu> =>
  menuSchema.parse((await agent.get(`/api/menus/${id}`)).body);

const removeMenu = (agent: Agent, id: string) => deleteThrough(agent, `/api/menus/${id}`);

const addDish = (agent: Agent, menuId: string, recipeId: string) =>
  agent.post(`/api/menus/${menuId}/dishes`).send({ recipeId });

const addDishWith = (menuId: string, fields: object) =>
  ana.post(`/api/menus/${menuId}/dishes`).send({ recipeId: pizza.id, ...fields });

const addedDish = async (agent: Agent, menuId: string, recipeId: string): Promise<MenuDish> =>
  menuDishSchema.parse((await addDish(agent, menuId, recipeId)).body);

const patchDish = (agent: Agent, menuId: string, dishId: string, body: object) =>
  agent.patch(`/api/menus/${menuId}/dishes/${dishId}`).send(body);

const changeDish = (agent: Agent, menuId: string, dishId: string, portions: unknown) =>
  patchDish(agent, menuId, dishId, { portions });

const changeDates = (agent: Agent, menuId: string, startDate: string, endDate: string) =>
  agent.put(`/api/menus/${menuId}`).send({ startDate, endDate });

const daysIn = async (agent: Agent, menuId: string) =>
  (await menuOf(agent, menuId)).dishes.map(({ day }) => day);

const removeDish = (agent: Agent, menuId: string, dishId: string) =>
  deleteThrough(agent, `/api/menus/${menuId}/dishes/${dishId}`);

const answerOf = (response: { status: number; body: unknown }) => [
  response.status,
  codeOf(response),
];

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  await removeStarterProducts(database);
  ana = await signInAs(app, demoUser.email);
  flour = await addedProduct(ana);
  pizza = await addedRecipe(ana, flour);
});
afterAll(async () => {
  events.closeAll();
  await close();
});

describe('POST /api/menus', () => {
  it.each([
    ['2098-12-24', '2098-12-24'],
    ['2098-12-24', '2099-03-01'],
  ])('saves a menu from %s to %s without dishes', async (startDate, endDate) => {
    const response = await addMenu(ana, startDate, endDate);

    expect(response.status).toBe(201);
    const menu = menuSchema.parse(response.body);
    expect(menu).toEqual({
      id: menu.id,
      startDate,
      endDate,
      ended: false,
      current: false,
      dishes: [],
    });
    expect(await menuOf(await signInAs(app, benEmail), menu.id)).toEqual(menu);
  });

  it.each([
    ['2098-12-24', '2098-12-23'],
    ['2098-02-30', '2098-03-01'],
    ['2098-12-24', '20266-12-24'],
    ['0000-01-01', '2098-12-24'],
    ['', ''],
  ])('refuses a menu from %j to %j', async (startDate, endDate) => {
    const response = await addMenu(ana, startDate, endDate);

    expect(answerOf(response)).toEqual([400, 'VALIDATION_ERROR']);
    expect(await menusOf(ana)).toEqual([]);
  });

  it('allows menus to overlap, also with the same dates', async () => {
    await addedMenu(ana);
    await addedMenu(ana);
    await addedMenu(ana, '2098-12-28', '2099-01-04');

    expect(await menusOf(ana)).toHaveLength(3);
  });
});

describe('GET /api/menus', () => {
  it('lists newest first by start date, then end date, with past menus', async () => {
    const past = await addedMenu(ana, '2020-05-01', '2020-05-07');
    const short = await addedMenu(ana, '2098-12-24', '2098-12-25');
    const first = await addedMenu(ana, '2098-12-24', '2098-12-31');
    const second = await addedMenu(ana, '2098-12-24', '2098-12-31');
    const next = await addedMenu(ana, '2099-01-01', '2099-01-01');

    const list = await menusOf(ana);

    expect(list.map(({ id }) => id)).toEqual(
      [next, second, first, short, past].map(({ id }) => id),
    );
    expect(list[0]).toEqual({
      id: next.id,
      startDate: '2099-01-01',
      endDate: '2099-01-01',
      ended: false,
      current: false,
      dishNames: [],
      shopping: { taken: 0, open: 0 },
    });
    expect(list.map(({ ended }) => ended)).toEqual([false, false, false, false, true]);
    expect((await menuOf(ana, past.id)).startDate).toBe('2020-05-01');
  });

  it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago'])(
    'marks the menus that include today in %s as current',
    async (timeZone) => {
      await database.update(households).set({ timeZone });
      const day = (daysFromToday: number) => dayIn(timeZone, daysFromToday);
      await addedMenu(ana, day(1), day(5));
      await addedMenu(ana, day(0), day(5));
      await addedMenu(ana, day(0), day(0));
      await addedMenu(ana, day(-5), day(0));
      await addedMenu(ana, day(-5), day(-1));

      const list = await menusOf(ana);

      expect(list.map(({ current }) => current)).toEqual([false, true, true, true, false]);
    },
  );
});

const overviewOf = async (agent: Agent, menuId: string) => {
  const overview = (await menusOf(agent)).find(({ id }) => id === menuId);
  return { dishNames: overview?.dishNames, shopping: overview?.shopping };
};

describe('what GET /api/menus tells about a menu', () => {
  it('names its dishes by day, the ones for any day last, then in the order added', async () => {
    const bread = await addedRecipe(ana, flour, { name: 'Bread' });
    const soup = await addedRecipe(ana, flour, { name: 'Soup' });
    const menu = await addedMenu(ana);
    await addedDish(ana, menu.id, soup.id);
    await addDishWith(menu.id, { day: '2098-12-26' });
    await addDishWith(menu.id, { recipeId: bread.id, day: '2098-12-25' });
    await addDishWith(menu.id, { day: '2098-12-25' });
    await addedDish(ana, menu.id, pizza.id);
    await deleteThrough(ana, `/api/recipes/${bread.id}`);

    expect((await overviewOf(ana, menu.id)).dishNames).toEqual([
      'Bread',
      'Pizza',
      'Pizza',
      'Soup',
      'Pizza',
    ]);
  });

  it('counts the taken and the open lines, extras included, but not those at home', async () => {
    const ingredients = await Promise.all(
      ['Salt', 'Yeast'].map((name) => addedProduct(ana, { name })),
    );
    const bread = await addedRecipe(ana, flour, {
      name: 'Bread',
      ingredients: [flour, ...ingredients].map(({ id }) => ({ productId: id, quantity: null })),
    });
    const menuId = await addedMenuId(ana);
    const empty = await addedMenu(ana);
    await addedDish(ana, menuId, bread.id);
    await ana
      .post(`/api/menus/${menuId}/list/items`)
      .send({ name: 'Napkins', quantity: null, group: { kind: 'any' } })
      .expect(201);
    const lines = await linesOf(ana, menuId);
    const mark = async (name: string, status: string) => {
      const line = lines.find((found) => found.name === name);
      await ana.patch(`/api/list-items/${line?.id}`).send({ status }).expect(200);
    };
    await mark('Napkins', 'taken');
    await mark('Salt', 'at_home');

    expect((await overviewOf(ana, menuId)).shopping).toEqual({ taken: 1, open: 2 });
    expect(await overviewOf(ana, empty.id)).toEqual({
      dishNames: [],
      shopping: { taken: 0, open: 0 },
    });
  });

  it('tells nothing about the menus of another household', async () => {
    const menuId = await addedMenuId(ana);
    await addedDish(ana, menuId, pizza.id);
    const cleo = await signInAs(app, cleoEmail);
    const theirs = await addedMenuId(cleo);

    expect((await menusOf(cleo)).map(({ id }) => id)).toEqual([theirs]);
    expect(await overviewOf(cleo, theirs)).toEqual({
      dishNames: [],
      shopping: { taken: 0, open: 0 },
    });
  });
});

describe('POST /api/menus/:id/dishes', () => {
  it('starts with the portions of the recipe', async () => {
    const menu = await addedMenu(ana);

    const response = await addDish(ana, menu.id, pizza.id);

    expect(response.status).toBe(201);
    const dish = menuDishSchema.parse(response.body);
    expect(dish).toEqual({
      id: dish.id,
      recipe: { id: pizza.id, name: 'Pizza', deleted: false, productIds: [flour.id] },
      portions: 4,
      day: null,
    });
    expect((await menuOf(ana, menu.id)).dishes).toEqual([dish]);
  });

  it.each([
    { portions: 9, day: '2098-12-25' },
    { portions: 1, day: null },
  ])('takes the given portions and day, %j', async (fields) => {
    const menu = await addedMenu(ana);

    const response = await addDishWith(menu.id, fields);

    expect(response.status).toBe(201);
    const dish = menuDishSchema.parse(response.body);
    expect(dish).toEqual({
      id: dish.id,
      recipe: { id: pizza.id, name: 'Pizza', deleted: false, productIds: [flour.id] },
      ...fields,
    });
    expect((await menuOf(ana, menu.id)).dishes).toEqual([dish]);
  });

  it.each(['2098-12-23', '2099-01-01'])('refuses %s, a day outside the menu', async (day) => {
    const menu = await addedMenu(ana);

    const response = await addDishWith(menu.id, { day });

    expect(answerOf(response)).toEqual([409, 'DAY_OUTSIDE_MENU']);
    expect((await menuOf(ana, menu.id)).dishes).toEqual([]);
  });

  it.each([{ portions: 0 }, { portions: 1.5 }, { portions: 1001 }, { portions: null }])(
    'refuses %j',
    async (fields) => {
      const menu = await addedMenu(ana);

      const response = await addDishWith(menu.id, fields);

      expect(answerOf(response)).toEqual([400, 'VALIDATION_ERROR']);
      expect((await menuOf(ana, menu.id)).dishes).toEqual([]);
    },
  );

  it('adds the same recipe more than once and keeps the order of adding', async () => {
    const bread = await addedRecipe(ana, flour, { name: 'Bread', portions: 2 });
    const menu = await addedMenu(ana);
    const recipeIds = [pizza.id, bread.id, pizza.id, bread.id];

    const added = await collectInSequence(recipeIds.length, (index) =>
      addedDish(ana, menu.id, recipeIds[index] ?? pizza.id),
    );

    expect((await menuOf(ana, menu.id)).dishes).toEqual(added);
    expect(added.map(({ portions }) => portions)).toEqual([4, 2, 4, 2]);
    await database.update(menuDishes).set({ createdAt: new Date(0) });
    expect((await menuOf(ana, menu.id)).dishes.map(({ id }) => id)).toEqual(
      added.map(({ id }) => id).toSorted(),
    );
  });

  it('refuses a recipe that is unknown, deleted or of another household', async () => {
    const cleo = await signInAs(app, cleoEmail);
    const theirs = await addedRecipe(cleo, await addedProduct(cleo));
    const deleted = await addedRecipe(ana, flour, { name: 'Bread' });
    await deleteThrough(ana, `/api/recipes/${deleted.id}`);
    const menu = await addedMenu(ana);

    const responses = await Promise.all(
      [unknownId, deleted.id, theirs.id].map((recipeId) => addDish(ana, menu.id, recipeId)),
    );

    expect(responses.map(answerOf)).toEqual(
      Array.from({ length: 3 }, () => [409, 'RECIPE_NOT_FOUND']),
    );
    expect((await menuOf(ana, menu.id)).dishes).toEqual([]);
  });

  it('refuses a malformed recipe and an unknown menu', async () => {
    const menu = await addedMenu(ana);

    expect((await addDish(ana, menu.id, 'nope')).status).toBe(400);
    expect(answerOf(await addDish(ana, unknownId, pizza.id))).toEqual([404, 'NOT_FOUND']);
  });
});

describe('a deleted recipe', () => {
  it('stays in the menus that already contain it, and only its dishes say so', async () => {
    const bread = await addedRecipe(ana, flour, { name: 'Bread' });
    const menu = await addedMenu(ana);
    const dish = await addedDish(ana, menu.id, pizza.id);
    const other = await addedDish(ana, menu.id, bread.id);

    await deleteThrough(ana, `/api/recipes/${pizza.id}`);

    expect((await menuOf(ana, menu.id)).dishes).toEqual([
      { ...dish, recipe: { ...dish.recipe, deleted: true } },
      other,
    ]);
    const changed = await changeDish(ana, menu.id, dish.id, 6);
    expect(menuDishSchema.parse(changed.body).recipe.deleted).toBe(true);
  });
});

describe('a changed recipe', () => {
  it('shows its new name in the menu', async () => {
    const menu = await addedMenu(ana);
    await addedDish(ana, menu.id, pizza.id);

    await ana.put(`/api/recipes/${pizza.id}`).send(recipeInput(flour, { name: 'Calzone' }));

    expect((await menuOf(ana, menu.id)).dishes[0]?.recipe.name).toBe('Calzone');
  });

  it('shows its new products in the menu, which warnings need', async () => {
    const salt = await addedProduct(ana, { name: 'Salt' });
    const menu = await addedMenu(ana);
    await addedDish(ana, menu.id, pizza.id);

    await ana.put(`/api/recipes/${pizza.id}`).send(recipeInput(salt));

    expect((await menuOf(ana, menu.id)).dishes[0]?.recipe.productIds).toEqual([salt.id]);
  });
});

describe('PATCH /api/menus/:id/dishes/:dishId', () => {
  it('changes the portions of that dish only, not of the recipe', async () => {
    const menu = await addedMenu(ana);
    const first = await addedDish(ana, menu.id, pizza.id);
    const second = await addedDish(ana, menu.id, pizza.id);

    const response = await changeDish(await signInAs(app, benEmail), menu.id, first.id, 1000);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ...first, portions: 1000 });
    expect((await menuOf(ana, menu.id)).dishes).toEqual([{ ...first, portions: 1000 }, second]);
    expect(recipeSchema.parse((await ana.get(`/api/recipes/${pizza.id}`)).body).portions).toBe(4);
  });

  it.each([0, -1, 1.5, '2', 1001, undefined])('refuses %j portions', async (portions) => {
    const menu = await addedMenu(ana);
    const dish = await addedDish(ana, menu.id, pizza.id);

    const response = await changeDish(ana, menu.id, dish.id, portions);

    expect(answerOf(response)).toEqual([400, 'VALIDATION_ERROR']);
    expect((await menuOf(ana, menu.id)).dishes).toEqual([dish]);
  });
});

// A menu from 24 to 31 December with one dish.
const menuWithDish = async () => {
  const menu = await addedMenu(ana);
  return { menu, dish: await addedDish(ana, menu.id, pizza.id) };
};

describe('assigning a day', () => {
  it.each(['2098-12-24', '2098-12-31'])('allows %s, a day at the edge of the menu', async (day) => {
    const { menu, dish } = await menuWithDish();

    const response = await patchDish(ana, menu.id, dish.id, { day });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ...dish, day });
    expect((await menuOf(ana, menu.id)).dishes).toEqual([{ ...dish, day }]);
  });

  it.each(['2098-12-23', '2099-01-01'])(
    'refuses %s and changes nothing, also with portions',
    async (day) => {
      const { menu, dish } = await menuWithDish();

      const responses = [
        await patchDish(ana, menu.id, dish.id, { day }),
        await patchDish(ana, menu.id, dish.id, { day, portions: 9 }),
      ];

      expect(responses.map(answerOf)).toEqual(
        Array.from({ length: 2 }, () => [409, 'DAY_OUTSIDE_MENU']),
      );
      expect((await menuOf(ana, menu.id)).dishes).toEqual([dish]);
    },
  );

  it('moves a dish and makes it unassigned again, leaving the portions', async () => {
    const { menu, dish } = await menuWithDish();
    await patchDish(ana, menu.id, dish.id, { day: '2098-12-25', portions: 6 });

    const moved = await patchDish(ana, menu.id, dish.id, { day: '2098-12-26' });
    const resized = await changeDish(ana, menu.id, dish.id, 7);
    const unassigned = await patchDish(ana, menu.id, dish.id, { day: null });

    expect(moved.body).toEqual({ ...dish, portions: 6, day: '2098-12-26' });
    expect(resized.body).toEqual({ ...dish, portions: 7, day: '2098-12-26' });
    expect(unassigned.body).toEqual({ ...dish, portions: 7, day: null });
  });

  it('allows several dishes on one day', async () => {
    const { menu, dish } = await menuWithDish();
    const second = await addedDish(ana, menu.id, pizza.id);

    await patchDish(ana, menu.id, dish.id, { day: '2098-12-25' });
    await patchDish(ana, menu.id, second.id, { day: '2098-12-25' });

    expect(await daysIn(ana, menu.id)).toEqual(['2098-12-25', '2098-12-25']);
  });

  it.each([{}, { day: '' }, { day: '2098-02-30' }, { day: 5 }])('refuses %j', async (body) => {
    const { menu, dish } = await menuWithDish();

    const response = await patchDish(ana, menu.id, dish.id, body);

    expect(answerOf(response)).toEqual([400, 'VALIDATION_ERROR']);
    expect((await menuOf(ana, menu.id)).dishes).toEqual([dish]);
  });
});

describe('PUT /api/menus/:id', () => {
  const days = ['2098-12-24', '2098-12-27', '2098-12-31', null];

  const planned = async (): Promise<Menu> => {
    const menu = await addedMenu(ana);
    await collectInSequence(days.length, async (index) => {
      const dish = await addedDish(ana, menu.id, pizza.id);
      return patchDish(ana, menu.id, dish.id, { day: days[index] });
    });
    return menuOf(ana, menu.id);
  };

  it.each([
    ['shrinking', '2098-12-25', '2098-12-30', [null, '2098-12-27', null, null]],
    ['extending', '2098-12-01', '2099-01-31', days],
    ['shifting', '2098-12-27', '2099-01-05', [null, '2098-12-27', '2098-12-31', null]],
    ['one day', '2098-12-31', '2098-12-31', [null, null, '2098-12-31', null]],
  ])(
    'keeps every dish when %s the dates, unassigning those left outside',
    async (_name, startDate, endDate, expected) => {
      const before = await planned();

      const response = await changeDates(
        await signInAs(app, benEmail),
        before.id,
        startDate,
        endDate,
      );

      expect(response.status).toBe(200);
      expect(menuSchema.parse(response.body)).toEqual({
        id: before.id,
        startDate,
        endDate,
        ended: false,
        current: false,
        dishes: before.dishes.map((dish, index) => ({ ...dish, day: expected[index] })),
      });
      expect(await menuOf(ana, before.id)).toEqual(response.body);
    },
  );

  it('leaves the dishes of other menus alone', async () => {
    const menu = await planned();
    const other = await planned();

    await changeDates(ana, menu.id, '2099-06-01', '2099-06-02');

    expect(await daysIn(ana, other.id)).toEqual(days);
  });

  it('refuses dates in the wrong order and changes nothing', async () => {
    const menu = await planned();

    const response = await changeDates(ana, menu.id, '2098-12-30', '2098-12-29');

    expect(answerOf(response)).toEqual([400, 'VALIDATION_ERROR']);
    expect(await menuOf(ana, menu.id)).toEqual(menu);
  });

  it('refuses an unknown menu', async () => {
    const response = await changeDates(ana, unknownId, '2098-12-24', '2098-12-25');

    expect(answerOf(response)).toEqual([404, 'NOT_FOUND']);
  });
});

describe('DELETE /api/menus/:id/dishes/:dishId', () => {
  it('removes that dish only', async () => {
    const menu = await addedMenu(ana);
    const first = await addedDish(ana, menu.id, pizza.id);
    const second = await addedDish(ana, menu.id, pizza.id);

    expect((await removeDish(ana, menu.id, first.id)).status).toBe(204);

    expect((await menuOf(ana, menu.id)).dishes).toEqual([second]);
    expect((await removeDish(ana, menu.id, first.id)).status).toBe(404);
  });

  it('does not reach a dish through another menu', async () => {
    const menu = await addedMenu(ana);
    const other = await addedMenu(ana);
    const dish = await addedDish(ana, menu.id, pizza.id);

    const responses = [
      await changeDish(ana, other.id, dish.id, 2),
      await removeDish(ana, other.id, dish.id),
    ];

    expect(responses.map(answerOf)).toEqual(Array.from({ length: 2 }, () => [404, 'NOT_FOUND']));
    expect((await menuOf(ana, menu.id)).dishes).toEqual([dish]);
  });
});

describe('DELETE /api/menus/:id', () => {
  it('deletes the menu with its dishes and keeps the recipes', async () => {
    const menu = await addedMenu(ana);
    await addedDish(ana, menu.id, pizza.id);

    const response = await removeMenu(await signInAs(app, benEmail), menu.id);

    expect(response.status).toBe(204);
    expect(await database.$count(menus)).toBe(0);
    expect(await database.$count(menuDishes)).toBe(0);
    expect((await ana.get(`/api/recipes/${pizza.id}`)).status).toBe(200);
    expect(answerOf(await removeMenu(ana, menu.id))).toEqual([404, 'NOT_FOUND']);
    expect((await ana.get(`/api/menus/${menu.id}`)).status).toBe(404);
  });
});

describe('another household', () => {
  it('sees neither the list nor a menu', async () => {
    const menu = await addedMenu(ana);
    const cleo = await signInAs(app, cleoEmail);

    expect(answerOf(await cleo.get(`/api/menus/${menu.id}`))).toEqual([404, 'NOT_FOUND']);
    expect(await menusOf(cleo)).toEqual([]);
  });

  it('can change neither a menu nor its dishes', async () => {
    const menu = await addedMenu(ana);
    const dish = await addedDish(ana, menu.id, pizza.id);
    const cleo = await signInAs(app, cleoEmail);
    const theirs = await addedRecipe(cleo, await addedProduct(cleo));

    const responses = [
      await addDish(cleo, menu.id, theirs.id),
      await changeDish(cleo, menu.id, dish.id, 2),
      await removeDish(cleo, menu.id, dish.id),
      await removeMenu(cleo, menu.id),
      await patchDish(cleo, menu.id, dish.id, { day: '2098-12-25' }),
      await patchDish(cleo, menu.id, dish.id, { day: '2030-01-01' }),
      await changeDates(cleo, menu.id, '2099-06-01', '2099-06-02'),
      await cleo.post(`/api/menus/${menu.id}/copy`).send({ startDate: '2099-06-01' }),
    ];

    expect(responses.map(answerOf)).toEqual(Array.from({ length: 8 }, () => [404, 'NOT_FOUND']));
    expect((await menuOf(ana, menu.id)).startDate).toBe(menu.startDate);
    expect((await menuOf(ana, menu.id)).dishes).toEqual([dish]);
  });

  it('cannot reach a dish through its own menu', async () => {
    const menu = await addedMenu(ana);
    const dish = await addedDish(ana, menu.id, pizza.id);
    const cleo = await signInAs(app, cleoEmail);
    const theirs = await addedMenu(cleo);

    const responses = [
      await changeDish(cleo, theirs.id, dish.id, 2),
      await removeDish(cleo, theirs.id, dish.id),
      await patchDish(cleo, theirs.id, dish.id, { day: theirs.startDate }),
    ];

    expect(responses.map(answerOf)).toEqual(Array.from({ length: 3 }, () => [404, 'NOT_FOUND']));
    const [row] = await database.select().from(menuDishes).where(eq(menuDishes.id, dish.id));
    expect(row).toMatchObject({ portions: 4, day: null });
  });
});

describe('malformed IDs', () => {
  it('are answered with 400', async () => {
    const menu = await addedMenu(ana);

    const responses = [
      await ana.get('/api/menus/nope'),
      await removeMenu(ana, 'nope'),
      await changeDish(ana, menu.id, 'nope', 2),
      await removeDish(ana, menu.id, 'nope'),
      await changeDates(ana, 'nope', '2098-12-24', '2098-12-25'),
      await ana.post('/api/menus/nope/copy').send({ startDate: '2099-06-01' }),
    ];

    expect(responses.map((response) => response.status)).toEqual([400, 400, 400, 400, 400, 400]);
  });
});

describe('live updates', () => {
  it('announce every change of a menu to the same household only', async () => {
    const ben = await watchEvents(app, events, benEmail);
    const cleo = await watchEvents(app, events, cleoEmail);

    const menu = await addedMenu(ana);
    const dish = await addedDish(ana, menu.id, pizza.id);
    await changeDish(ana, menu.id, dish.id, 2);
    await patchDish(ana, menu.id, dish.id, { day: menu.startDate });
    await changeDates(ana, menu.id, '2099-06-01', '2099-06-02');
    await removeDish(ana, menu.id, dish.id);
    await removeMenu(ana, menu.id);

    const planned = changedFrame('menus');
    const list = `event: changed\ndata: {"topic":"list","menuId":"${menu.id}"}\n\n`;
    // Adding a dish, changing its portions, the dates and removing it change the list too.
    expect(ben.frames).toEqual([
      planned,
      list,
      planned,
      list,
      planned,
      planned,
      list,
      planned,
      list,
      planned,
      planned,
    ]);
    expect(cleo.frames).toEqual([]);
  });

  it('say nothing when a change is refused', async () => {
    const menu = await addedMenu(ana);
    const ben = await watchEvents(app, events, benEmail);

    await addDish(ana, menu.id, unknownId);
    await removeDish(ana, menu.id, unknownId);
    await changeDates(ana, unknownId, '2098-12-24', '2098-12-25');
    const dishless = await patchDish(ana, menu.id, unknownId, { day: '2030-01-01' });

    expect(answerOf(dishless)).toEqual([409, 'DAY_OUTSIDE_MENU']);
    expect(ben.frames).toEqual([]);
  });
});
