import { readFile } from 'node:fs/promises';
import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { demoUser, type ProductLine, type Product } from '@grocery-planner/shared';
import { listItems } from '../../src/db/schema';
import { seedDevelopmentData } from '../../src/db/seed';
import { createEventBus } from '../../src/platform/event-bus';
import { inSequence } from '../../src/platform/in-sequence';
import { resetAuthTables } from '../support/auth-flow';
import {
  cleoEmail,
  codeOf,
  deleteThrough,
  signInAs,
  unknownId,
  watchEvents,
  type Agent,
} from '../support/household-session';
import { addedProduct, productInput, removeStarterProducts } from '../support/products';
import { createTestApp } from '../support/test-app';
import {
  addedDishId,
  addedMenuId,
  addedRecipe,
  addedStore,
  asProductLine,
  editRecipe,
  linesOf,
} from '../support/menus';

const events = createEventBus();
const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  events,
});

let ana: Agent;

const listOf = async (menuId: string, agent: Agent = ana): Promise<Array<ProductLine>> =>
  (await linesOf(agent, menuId)).map(asProductLine);

const linesByName = async (menuId: string) =>
  Object.fromEntries((await listOf(menuId)).map((line) => [line.name, line]));

const idsOf = async (menuId: string) =>
  Object.fromEntries((await listOf(menuId)).map(({ name, id }) => [name, id]));

const need = (amounts: Partial<ProductLine['need']>): ProductLine['need'] => ({
  g: null,
  ml: null,
  pcs: null,
  pack: null,
  ...amounts,
});

const changeProduct = (product: Product, overrides: Record<string, unknown>) =>
  ana
    .put(`/api/products/${product.id}`)
    .send(productInput({ name: product.name, unit: product.unit, ...overrides }))
    .expect(200);

const listFrame = (menuId: string): string =>
  `event: changed\ndata: {"topic":"list","menuId":"${menuId}"}\n\n`;

const listFrames = (frames: ReadonlyArray<string>) =>
  frames.filter((frame) => frame.includes('"topic":"list"'));

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  await removeStarterProducts(database);
  ana = await signInAs(app, demoUser.email);
});
afterAll(async () => {
  events.closeAll();
  await close();
});

const addExampleProducts = async () => {
  const storeA = await addedStore(ana, 'Store A');
  const inStoreA = { storeId: storeA.id };
  const pack = { pack: { amount: 1, unit: 'kg' } };
  return {
    storeA,
    pizzaFlour: await addedProduct(ana, { ...inStoreA, ...pack, brandNote: 'Caputo, blue pack' }),
    regularFlour: await addedProduct(ana, { ...inStoreA, ...pack, name: 'Regular flour' }),
    milk: await addedProduct(ana, { ...inStoreA, name: 'Milk', unit: 'ml' }),
    eggs: await addedProduct(ana, { ...inStoreA, name: 'Eggs', unit: 'pcs' }),
    tomatoes: await addedProduct(ana, { ...inStoreA, name: 'Tomatoes', buyFresh: true }),
    salt: await addedProduct(ana, { name: 'Salt' }),
  };
};

const addExample = async () => {
  const products = await addExampleProducts();
  const { pizzaFlour, regularFlour, milk, eggs, tomatoes, salt } = products;
  const pizza = await addedRecipe(ana, 'Pizza', 4, [
    [pizzaFlour, 500, 'g'],
    [tomatoes, 400, 'g'],
    [salt],
  ]);
  const pancakes = await addedRecipe(ana, 'Pancakes', 4, [
    [regularFlour, 300, 'g'],
    [milk, 500, 'ml'],
    [eggs, 2, 'pcs'],
  ]);
  const salad = await addedRecipe(ana, 'Salad', 2, [[tomatoes, 300, 'g']]);
  const menuId = await addedMenuId(ana);
  const pizzaDishId = await addedDishId(ana, menuId, pizza, 6);
  const pancakesDishId = await addedDishId(ana, menuId, pancakes, 6);
  const saladDishId = await addedDishId(ana, menuId, salad, 4);
  return { ...products, pizza, salad, menuId, pizzaDishId, pancakesDishId, saladDishId };
};

describe('GET /api/menus/:id/list', () => {
  it('is empty for a menu without dishes', async () => {
    const response = await ana.get(`/api/menus/${await addedMenuId(ana)}/list`);

    expect([response.status, response.body]).toEqual([200, []]);
  });

  it('lists the worked example alphabetically', async () => {
    const { menuId, storeA } = await addExample();
    const inStoreA = { kind: 'store', store: storeA };
    const pack = { amount: 1, unit: 'kg' };

    const lines = await listOf(menuId);

    const unchanged = {
      kind: 'product',
      customQuantity: null,
      status: 'open',
      movedFrom: null,
      isNeeded: true,
      extra: null,
    };
    expect(
      lines.map(
        ({ id: _id, productId: _product, kind, customQuantity, status, movedFrom, ...line }) => {
          const { isNeeded, extra, ...shown } = line;
          expect({ kind, customQuantity, status, movedFrom, isNeeded, extra }).toEqual(unchanged);
          return shown;
        },
      ),
    ).toEqual([
      { name: 'Eggs', brandNote: null, pack: null, need: need({ pcs: 3 }), group: inStoreA },
      { name: 'Milk', brandNote: null, pack: null, need: need({ ml: 750 }), group: inStoreA },
      {
        name: 'Pizza flour',
        brandNote: 'Caputo, blue pack',
        pack,
        need: need({ g: 750 }),
        group: inStoreA,
      },
      { name: 'Regular flour', brandNote: null, pack, need: need({ g: 450 }), group: inStoreA },
      { name: 'Salt', brandNote: null, pack: null, need: need({}), group: { kind: 'any' } },
      {
        name: 'Tomatoes',
        brandNote: null,
        pack: null,
        need: need({ g: 1200 }),
        group: { kind: 'fresh' },
      },
    ]);
  });

  it('adds up one product across units and repeated dishes on one line', async () => {
    const flour = await addedProduct(ana);
    const bread = await addedRecipe(ana, 'Bread', 2, [[flour, 1, 'kg']]);
    const cake = await addedRecipe(ana, 'Cake', 1, [[flour, 2, 'pcs']]);
    const menuId = await addedMenuId(ana);
    await addedDishId(ana, menuId, bread);
    await addedDishId(ana, menuId, bread, 1);
    await addedDishId(ana, menuId, cake);

    const lines = await listOf(menuId);

    expect(lines.map((line) => line.need)).toEqual([need({ g: 1500, pcs: 2 })]);
  });

  it('adds up packs, apart from a weight of the same product', async () => {
    const gnocchi = await addedProduct(ana, { name: 'Gnocchi', unit: 'pack' });
    const baked = await addedRecipe(ana, 'Baked', 2, [[gnocchi, 1, 'pack']]);
    const soup = await addedRecipe(ana, 'Soup', 1, [[gnocchi, 200, 'g']]);
    const menuId = await addedMenuId(ana);
    await addedDishId(ana, menuId, baked);
    await addedDishId(ana, menuId, baked, 1);
    await addedDishId(ana, menuId, soup);

    const lines = await listOf(menuId);

    expect(lines.map((line) => line.need)).toEqual([need({ g: 200, pack: 1.5 })]);

    await addedDishId(ana, menuId, baked);

    expect((await listOf(menuId)).map((line) => line.need)).toEqual([need({ g: 200, pack: 2.5 })]);
  });

  it('saves a recipe and a list with a huge amount', async () => {
    const flour = await addedProduct(ana);
    const huge = await addedRecipe(ana, 'Feast', 1, [[flour, 1, 'g']]);
    const menuId = await addedMenuId(ana);
    await addedDishId(ana, menuId, huge, 1000);

    await editRecipe(ana, huge, 1, [[flour, 999_999, 'kg']]);

    expect((await listOf(menuId))[0]?.need).toEqual(need({ g: 999_999_000_000 }));
  });

  it('is not found for an unknown menu, and a malformed ID is refused', async () => {
    const unknown = await ana.get(`/api/menus/${unknownId}/list`);
    const malformed = await ana.get('/api/menus/1/list');

    expect([unknown.status, codeOf(unknown)]).toEqual([404, 'NOT_FOUND']);
    expect(malformed.status).toBe(400);
  });

  it('is not found for another household, whose changes leave the list alone', async () => {
    const { menuId } = await addExample();
    const cleo = await signInAs(app, cleoEmail);
    const before = await listOf(menuId);

    const response = await cleo.get(`/api/menus/${menuId}/list`);
    const store = before.find((line) => line.group.kind === 'store')?.group;
    if (store?.kind !== 'store') {
      throw new Error('The example has no store line');
    }
    await deleteThrough(cleo, `/api/stores/${store.store.id}`).expect(404);

    expect([response.status, codeOf(response)]).toEqual([404, 'NOT_FOUND']);
    expect(await listOf(menuId)).toEqual(before);
  });
});

describe('a change to the dishes', () => {
  it('updates the list, keeps the line IDs and announces it', async () => {
    const { menuId, pizzaDishId, salad } = await addExample();
    const before = await idsOf(menuId);
    const { frames } = await watchEvents(app, events, demoUser.email);
    const other = await watchEvents(app, events, cleoEmail);

    await addedDishId(ana, menuId, salad);
    expect((await linesByName(menuId)).Tomatoes?.need).toEqual(need({ g: 1500 }));
    await ana.patch(`/api/menus/${menuId}/dishes/${pizzaDishId}`).send({ portions: 4 });
    expect((await linesByName(menuId))['Pizza flour']?.need).toEqual(need({ g: 500 }));

    expect(await idsOf(menuId)).toEqual(before);
    expect(listFrames(frames)).toEqual([listFrame(menuId), listFrame(menuId)]);

    await deleteThrough(ana, `/api/menus/${menuId}/dishes/${pizzaDishId}`).expect(204);

    const after = await idsOf(menuId);
    expect(Object.keys(after)).toEqual(['Eggs', 'Milk', 'Regular flour', 'Tomatoes']);
    expect(before).toMatchObject(after);
    expect(listFrames(frames)).toHaveLength(3);
    expect(other.frames).toEqual([]);
  });

  it('leaves the lines as they are when a day is assigned or the dates change', async () => {
    const { menuId, pizzaDishId } = await addExample();
    const before = await listOf(menuId);
    const { frames } = await watchEvents(app, events, demoUser.email);

    await ana
      .patch(`/api/menus/${menuId}/dishes/${pizzaDishId}`)
      .send({ day: '2098-12-25' })
      .expect(200);
    await ana
      .put(`/api/menus/${menuId}`)
      .send({ startDate: '2099-01-01', endDate: '2099-01-02' })
      .expect(200);

    expect(await listOf(menuId)).toEqual(before);
    // Only the dates recalculate the list.
    expect(listFrames(frames)).toHaveLength(1);
  });

  it('empties the list with the last dish', async () => {
    const flour = await addedProduct(ana);
    const menuId = await addedMenuId(ana);
    const dishId = await addedDishId(ana, menuId, await addedRecipe(ana, 'Bread', 1, [[flour]]));

    await deleteThrough(ana, `/api/menus/${menuId}/dishes/${dishId}`).expect(204);

    expect(await listOf(menuId)).toEqual([]);
  });

  it('goes away with its menu', async () => {
    const { menuId } = await addExample();

    await deleteThrough(ana, `/api/menus/${menuId}`).expect(204);

    expect(await database.$count(listItems, eq(listItems.menuId, menuId))).toBe(0);
  });
});

describe('an edited recipe', () => {
  it('updates every menu that contains it and announces each one', async () => {
    const { menuId, salad, tomatoes, eggs } = await addExample();
    const secondMenuId = await addedMenuId(ana);
    await addedDishId(ana, secondMenuId, salad);
    const untouchedMenuId = await addedMenuId(ana);
    const before = await idsOf(menuId);
    const { frames } = await watchEvents(app, events, demoUser.email);

    await editRecipe(ana, salad, 4, [
      [tomatoes, 300, 'g'],
      [eggs, 1, 'pcs'],
    ]);

    expect((await linesByName(menuId)).Tomatoes?.need).toEqual(need({ g: 900 }));
    expect((await linesByName(menuId)).Eggs?.need).toEqual(need({ pcs: 4 }));
    expect((await listOf(secondMenuId)).map(({ name }) => name)).toEqual(['Eggs', 'Tomatoes']);
    expect(await idsOf(menuId)).toEqual(before);
    expect(listFrames(frames).toSorted()).toEqual(
      [listFrame(menuId), listFrame(secondMenuId)].toSorted(),
    );
    expect(await listOf(untouchedMenuId)).toEqual([]);
  });
});

describe('an edited product', () => {
  it('updates its lines and announces their menus', async () => {
    const { menuId, pizzaFlour } = await addExample();
    const before = await idsOf(menuId);
    const { frames } = await watchEvents(app, events, demoUser.email);

    await changeProduct(pizzaFlour, {
      name: 'Tipo 00 flour',
      pack: { amount: 500, unit: 'g' },
      brandNote: 'Red pack',
    });

    const line = (await linesByName(menuId))['Tipo 00 flour'];
    expect(line).toMatchObject({
      id: before['Pizza flour'],
      pack: { amount: 500, unit: 'g' },
      brandNote: 'Red pack',
      group: { kind: 'any' },
    });
    expect(listFrames(frames)).toEqual([listFrame(menuId)]);
  });

  it('moves its lines in a bulk change', async () => {
    const { menuId, milk, salt, storeA } = await addExample();
    const before = await idsOf(menuId);
    const { frames } = await watchEvents(app, events, demoUser.email);

    await ana
      .patch('/api/products/bulk')
      .send({ productIds: [salt.id], storeId: storeA.id })
      .expect(204);
    await ana
      .patch('/api/products/bulk')
      .send({ productIds: [milk.id], buyFresh: true })
      .expect(204);

    const lines = await linesByName(menuId);
    expect(lines.Salt?.group).toEqual({ kind: 'store', store: storeA });
    expect(lines.Milk?.group).toEqual({ kind: 'fresh' });
    expect(await idsOf(menuId)).toEqual(before);
    expect(listFrames(frames)).toEqual([listFrame(menuId), listFrame(menuId)]);
  });
});

describe('a changed store', () => {
  it('shows its new name at once and announces the lists that show it', async () => {
    const { menuId, storeA } = await addExample();
    const before = await idsOf(menuId);
    const { frames } = await watchEvents(app, events, demoUser.email);

    await ana.put(`/api/stores/${storeA.id}`).send({ name: 'Market' }).expect(200);

    expect((await linesByName(menuId)).Eggs?.group).toEqual({
      kind: 'store',
      store: { id: storeA.id, name: 'Market' },
    });
    expect(await idsOf(menuId)).toEqual(before);
    expect(listFrames(frames)).toEqual([listFrame(menuId)]);
  });

  it('can be deleted, which moves its lines to any store', async () => {
    const { menuId, storeA } = await addExample();
    const before = await idsOf(menuId);
    const { frames } = await watchEvents(app, events, demoUser.email);

    await deleteThrough(ana, `/api/stores/${storeA.id}`).expect(204);

    const kinds = (await listOf(menuId)).map(({ name, group }) => [name, group.kind]);
    expect(kinds).toEqual([
      ['Eggs', 'any'],
      ['Milk', 'any'],
      ['Pizza flour', 'any'],
      ['Regular flour', 'any'],
      ['Salt', 'any'],
      ['Tomatoes', 'fresh'],
    ]);
    expect(await idsOf(menuId)).toEqual(before);
    expect(listFrames(frames)).toEqual([listFrame(menuId)]);
  });
});

describe('deleting and adding', () => {
  it('keeps counting a deleted recipe and its deleted product', async () => {
    const { menuId, salad, pizza, salt, pizzaDishId } = await addExample();
    const before = await listOf(menuId);
    const { frames } = await watchEvents(app, events, demoUser.email);

    await deleteThrough(ana, `/api/recipes/${salad.id}`).expect(204);
    await deleteThrough(ana, `/api/recipes/${pizza.id}`).expect(204);
    await deleteThrough(ana, `/api/products/${salt.id}`).expect(204);
    await addedProduct(ana, { name: 'Sugar' });
    await addedRecipe(ana, 'Toast', 1, [[await addedProduct(ana, { name: 'Bread' })]]);

    expect(await listOf(menuId)).toEqual(before);
    expect(listFrames(frames)).toEqual([]);
    await ana.patch(`/api/menus/${menuId}/dishes/${pizzaDishId}`).send({ portions: 8 });
    const lines = await linesByName(menuId);
    expect([lines.Salt?.need, lines.Tomatoes?.need]).toEqual([need({}), need({ g: 1400 })]);
  });
});

const migration = new URL('../../drizzle/0007_add-list-items.sql', import.meta.url);

const storedLines = () =>
  database
    .select()
    .from(listItems)
    .orderBy(asc(listItems.menuId), asc(listItems.productId))
    .then((lines) =>
      lines.map(({ id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...line }) => line),
    );

describe('the migration that adds the list', () => {
  it('fills the lists of existing menus as the app calculates them', async () => {
    const { menuId, salad, pizza, pizzaFlour, milk, salt, eggs } = await addExample();
    const mixed = await addedRecipe(ana, 'Mixed', 3, [
      [pizzaFlour, 2, 'pcs'],
      [milk, 1, 'tbsp'],
      [salt, 0.001, 'kg'],
      [eggs],
    ]);
    const thinned = await addedRecipe(ana, 'Thinned', 1000, [[milk, 0.001, 'ml']]);
    const otherRecipe = await addedRecipe(ana, 'Other', 2, [
      [milk, 1.5, 'l'],
      [salt, 1, 'tsp'],
      [eggs],
    ]);
    const secondMenuId = await addedMenuId(ana);
    await inSequence([mixed, mixed, otherRecipe, salad], async (recipe) => {
      await addedDishId(ana, menuId, recipe);
    });
    await addedDishId(ana, secondMenuId, thinned, 1);
    await addedDishId(ana, secondMenuId, await addedRecipe(ana, 'Taste', 1, [[salt]]));
    await addedMenuId(ana);
    await deleteThrough(ana, `/api/recipes/${pizza.id}`).expect(204);
    const expected = await storedLines();
    await database.delete(listItems);
    const statements = (await readFile(migration, 'utf8')).split('--> statement-breakpoint');
    const fill = statements.find((statement) => statement.includes('INSERT INTO "list_items"'));

    await database.$client.query(fill ?? '');

    expect(expected.length).toBeGreaterThan(6);
    expect(await storedLines()).toEqual(expected);
  });
});
