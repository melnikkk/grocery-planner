import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  demoUser,
  menuSchema,
  type Menu,
  type Product,
  type Recipe,
} from '@grocery-planner/shared';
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
import { addedMenuId, addedRecipe, asProductLine, dayIn, linesOf } from '../support/menus';
import { addedProduct, removeStarterProducts } from '../support/products';
import { createTestApp } from '../support/test-app';

const events = createEventBus();
const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  events,
});

let ana: Agent;
let flour: Product;
let pizza: Recipe;
let soup: Recipe;
let menuId: string;

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  await removeStarterProducts(database);
  ana = await signInAs(app, demoUser.email);
  flour = await addedProduct(ana, { name: 'Flour' });
  pizza = await addedRecipe(ana, 'Pizza', 4, [[flour, 500, 'g']]);
  soup = await addedRecipe(ana, 'Soup', 2, [[flour, 10, 'g']]);
  // From 24 to 31 December 2098.
  menuId = await addedMenuId(ana);
  await addDish(pizza, { day: '2098-12-26', portions: 6 });
  await addDish(soup);
  await addDish(pizza, { day: '2098-12-24' });
});
afterAll(async () => {
  events.closeAll();
  await close();
});

const addDish = (recipe: Recipe, fields: object = {}, menu = menuId) =>
  ana
    .post(`/api/menus/${menu}/dishes`)
    .send({ recipeId: recipe.id, ...fields })
    .expect(201);

const copy = (startDate: unknown, id = menuId, agent: Agent = ana) =>
  agent.post(`/api/menus/${id}/copy`).send({ startDate });

const copied = async (startDate: string, id = menuId): Promise<Menu> =>
  menuSchema.parse((await copy(startDate, id).expect(201)).body);

const menuOf = async (id: string): Promise<Menu> =>
  menuSchema.parse((await ana.get(`/api/menus/${id}`)).body);

const dishesOf = ({ dishes }: Menu) =>
  dishes.map(({ recipe, portions, day }) => [recipe.name, portions, day]);

const deleteRecipe = (recipe: Recipe) =>
  deleteThrough(ana, `/api/recipes/${recipe.id}`).expect(204);

describe('copying a menu', () => {
  it('keeps the length, the dishes in their order, the portions and the place in the menu', async () => {
    const menu = await copied('2099-02-27');

    expect([menu.startDate, menu.endDate]).toEqual(['2099-02-27', '2099-03-06']);
    expect(dishesOf(menu)).toEqual([
      ['Pizza', 6, '2099-03-01'],
      ['Soup', 2, null],
      ['Pizza', 4, '2099-02-27'],
    ]);
    expect(await menuOf(menu.id)).toEqual(menu);
  });

  it('puts a dish that is added later after the copied ones', async () => {
    const menu = await copied('2099-02-27');

    await addDish(soup, { portions: 9 }, menu.id);

    expect(dishesOf(await menuOf(menu.id)).at(-1)).toEqual(['Soup', 9, null]);
  });

  it('calculates its own list, without the extras, ticks and changes of the original', async () => {
    const [line] = (await linesOf(ana, menuId)).map(asProductLine);
    const napkins = { name: 'Napkins', quantity: null, group: { kind: 'any' } };
    await ana.post(`/api/menus/${menuId}/list/items`).send(napkins).expect(201);
    const change = (body: object) =>
      ana.patch(`/api/list-items/${line?.id}`).send(body).expect(200);
    await change({ quantity: { amount: 2, unit: 'kg' } });
    await change({ status: 'taken' });

    const lines = await linesOf(ana, (await copied('2099-02-27')).id);

    // 750 g and 500 g for the pizzas and 10 g for the soup.
    expect(lines).toMatchObject([
      { name: 'Flour', need: { g: 1260 }, status: 'open', customQuantity: null, extra: null },
    ]);
  });

  it('leaves the copy and the original independent of each other', async () => {
    const original = await menuOf(menuId);
    const originalLines = await linesOf(ana, menuId);
    const menu = await copied('2099-02-27');
    const lines = await linesOf(ana, menu.id);

    await deleteThrough(ana, `/api/menus/${menu.id}/dishes/${menu.dishes[0]?.id}`).expect(204);
    expect(await menuOf(menuId)).toEqual(original);
    expect(await linesOf(ana, menuId)).toEqual(originalLines);

    const second = await copied('2099-05-01');
    await deleteThrough(ana, `/api/menus/${menuId}`).expect(204);
    expect(dishesOf(await menuOf(second.id))).toHaveLength(3);
    expect(await linesOf(ana, second.id)).toMatchObject([
      { need: lines.map(asProductLine)[0]?.need },
    ]);
  });

  it('leaves out the dishes whose recipe was deleted, even if none is left', async () => {
    await deleteRecipe(pizza);
    expect(dishesOf(await copied('2099-02-27'))).toEqual([['Soup', 2, null]]);

    await deleteRecipe(soup);
    const empty = await copied('2099-02-27');
    expect(empty.dishes).toEqual([]);
    expect(await linesOf(ana, empty.id)).toEqual([]);
    expect((await menuOf(menuId)).dishes).toHaveLength(3);
  });

  it('brings a past menu, whose list is frozen, back with a list of its own', async () => {
    const past = { startDate: dayIn('Europe/Warsaw', -20), endDate: dayIn('Europe/Warsaw', -10) };
    const old = menuSchema.parse((await ana.post('/api/menus').send(past).expect(201)).body);
    await addDish(pizza, {}, old.id);
    expect(await linesOf(ana, old.id)).toEqual([]);

    const menu = await copied('2099-02-27', old.id);

    expect(menu.ended).toBe(false);
    expect(await linesOf(ana, menu.id)).toMatchObject([{ need: { g: 500 } }]);
  });

  it('tells the household about the new menu and its list', async () => {
    const ben = await watchEvents(app, events, benEmail);
    const cleo = await watchEvents(app, events, cleoEmail);

    const { id } = await copied('2099-02-27');

    const list = `event: changed\ndata: {"topic":"list","menuId":"${id}"}\n\n`;
    expect(ben.frames).toEqual([list, changedFrame('menus')]);
    expect(cleo.frames).toEqual([]);
  });

  it('refuses a date that is not one and an unknown menu', async () => {
    const answers = [await copy(''), await copy('2099-02-30'), await copy('2099-02-27', unknownId)];

    expect(answers.map(({ status }) => status)).toEqual([400, 400, 404]);
    expect(answers.map(codeOf)).toEqual(['VALIDATION_ERROR', 'VALIDATION_ERROR', 'NOT_FOUND']);
  });
});
