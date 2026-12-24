import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  demoUser,
  menuDishSchema,
  menuSchema,
  menuSummarySchema,
  recipeSchema,
  type Menu,
  type MenuDish,
  type Product,
  type Recipe,
} from '@grocery-planner/shared';
import { menuDishes, menus } from '../../src/db/schema';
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

const addMenu = (agent: Agent, startDate = '2026-12-24', endDate = '2026-12-31') =>
  agent.post('/api/menus').send({ startDate, endDate });

const addedMenu = async (agent: Agent, startDate?: string, endDate?: string): Promise<Menu> =>
  menuSchema.parse((await addMenu(agent, startDate, endDate)).body);

const menusOf = async (agent: Agent) =>
  menuSummarySchema.array().parse((await agent.get('/api/menus')).body);

const menuOf = async (agent: Agent, id: string): Promise<Menu> =>
  menuSchema.parse((await agent.get(`/api/menus/${id}`)).body);

const removeMenu = (agent: Agent, id: string) => deleteThrough(agent, `/api/menus/${id}`);

const addDish = (agent: Agent, menuId: string, recipeId: string) =>
  agent.post(`/api/menus/${menuId}/dishes`).send({ recipeId });

const addedDish = async (agent: Agent, menuId: string, recipeId: string): Promise<MenuDish> =>
  menuDishSchema.parse((await addDish(agent, menuId, recipeId)).body);

const changeDish = (agent: Agent, menuId: string, dishId: string, portions: unknown) =>
  agent.patch(`/api/menus/${menuId}/dishes/${dishId}`).send({ portions });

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
    ['2026-12-24', '2026-12-24'],
    ['2026-12-24', '2027-03-01'],
  ])('saves a menu from %s to %s without dishes', async (startDate, endDate) => {
    const response = await addMenu(ana, startDate, endDate);

    expect(response.status).toBe(201);
    const menu = menuSchema.parse(response.body);
    expect(menu).toEqual({ id: menu.id, startDate, endDate, dishes: [] });
    expect(await menuOf(await signInAs(app, benEmail), menu.id)).toEqual(menu);
  });

  it.each([
    ['2026-12-24', '2026-12-23'],
    ['2026-02-30', '2026-03-01'],
    ['2026-12-24', '20266-12-24'],
    ['0000-01-01', '2026-12-24'],
    ['', ''],
  ])('refuses a menu from %j to %j', async (startDate, endDate) => {
    const response = await addMenu(ana, startDate, endDate);

    expect(answerOf(response)).toEqual([400, 'VALIDATION_ERROR']);
    expect(await menusOf(ana)).toEqual([]);
  });

  it('allows menus to overlap, also with the same dates', async () => {
    await addedMenu(ana);
    await addedMenu(ana);
    await addedMenu(ana, '2026-12-28', '2027-01-04');

    expect(await menusOf(ana)).toHaveLength(3);
  });
});

describe('GET /api/menus', () => {
  it('lists newest first by start date, then end date, with past menus', async () => {
    const past = await addedMenu(ana, '2020-05-01', '2020-05-07');
    const short = await addedMenu(ana, '2026-12-24', '2026-12-25');
    const first = await addedMenu(ana, '2026-12-24', '2026-12-31');
    const second = await addedMenu(ana, '2026-12-24', '2026-12-31');
    const next = await addedMenu(ana, '2027-01-01', '2027-01-01');

    const list = await menusOf(ana);

    expect(list.map(({ id }) => id)).toEqual(
      [next, second, first, short, past].map(({ id }) => id),
    );
    expect(list[0]).toEqual({ id: next.id, startDate: '2027-01-01', endDate: '2027-01-01' });
    expect((await menuOf(ana, past.id)).startDate).toBe('2020-05-01');
  });
});

describe('POST /api/menus/:id/dishes', () => {
  it('starts with the portions of the recipe', async () => {
    const menu = await addedMenu(ana);

    const response = await addDish(ana, menu.id, pizza.id);

    expect(response.status).toBe(201);
    const dish = menuDishSchema.parse(response.body);
    expect(dish).toEqual({ id: dish.id, recipe: { id: pizza.id, name: 'Pizza' }, portions: 4 });
    expect((await menuOf(ana, menu.id)).dishes).toEqual([dish]);
  });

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
  it('stays in the menus that already contain it', async () => {
    const menu = await addedMenu(ana);
    const dish = await addedDish(ana, menu.id, pizza.id);

    await deleteThrough(ana, `/api/recipes/${pizza.id}`);

    expect((await menuOf(ana, menu.id)).dishes).toEqual([dish]);
    expect((await changeDish(ana, menu.id, dish.id, 6)).status).toBe(200);
  });
});

describe('a renamed recipe', () => {
  it('shows its new name in the menu', async () => {
    const menu = await addedMenu(ana);
    await addedDish(ana, menu.id, pizza.id);

    await ana.put(`/api/recipes/${pizza.id}`).send(recipeInput(flour, { name: 'Calzone' }));

    expect((await menuOf(ana, menu.id)).dishes[0]?.recipe.name).toBe('Calzone');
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
    ];

    expect(responses.map(answerOf)).toEqual(Array.from({ length: 4 }, () => [404, 'NOT_FOUND']));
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
    ];

    expect(responses.map(answerOf)).toEqual(Array.from({ length: 2 }, () => [404, 'NOT_FOUND']));
    const [row] = await database.select().from(menuDishes).where(eq(menuDishes.id, dish.id));
    expect(row?.portions).toBe(4);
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
    ];

    expect(responses.map((response) => response.status)).toEqual([400, 400, 400, 400]);
  });
});

describe('live updates', () => {
  it('announce every change of a menu to the same household only', async () => {
    const ben = await watchEvents(app, events, benEmail);
    const cleo = await watchEvents(app, events, cleoEmail);

    const menu = await addedMenu(ana);
    const dish = await addedDish(ana, menu.id, pizza.id);
    await changeDish(ana, menu.id, dish.id, 2);
    await removeDish(ana, menu.id, dish.id);
    await removeMenu(ana, menu.id);

    expect(ben.frames).toEqual(Array.from({ length: 5 }, () => changedFrame('menus')));
    expect(cleo.frames).toEqual([]);
  });

  it('say nothing when a change is refused', async () => {
    const menu = await addedMenu(ana);
    const ben = await watchEvents(app, events, benEmail);

    await addDish(ana, menu.id, unknownId);
    await removeDish(ana, menu.id, unknownId);

    expect(ben.frames).toEqual([]);
  });
});
