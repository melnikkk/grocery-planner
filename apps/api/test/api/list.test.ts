import { readFile } from 'node:fs/promises';
import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  demoUser,
  listLineSchema,
  menuDishSchema,
  menuSchema,
  recipeSchema,
  storeSchema,
  type ListLine,
  type Product,
  type Recipe,
  type Store,
} from '@grocery-planner/shared';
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

const events = createEventBus();
const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  events,
});

let ana: Agent;

type Ingredient = [product: Product, amount?: number, unit?: string];

const ingredientsInput = (ingredients: ReadonlyArray<Ingredient>) =>
  ingredients.map(([product, amount, unit]) => ({
    productId: product.id,
    quantity: amount === undefined ? null : { amount, unit },
  }));

const recipeInput = (name: string, portions: number, ingredients: ReadonlyArray<Ingredient>) => ({
  name,
  portions,
  sourceUrl: null,
  note: null,
  ingredients: ingredientsInput(ingredients),
});

const addedRecipe = async (
  name: string,
  portions: number,
  ingredients: ReadonlyArray<Ingredient>,
): Promise<Recipe> => {
  const response = await ana.post('/api/recipes').send(recipeInput(name, portions, ingredients));
  return recipeSchema.parse(response.body);
};

const editRecipe = (
  recipe: Recipe,
  portions: number,
  ingredients: ReadonlyArray<Ingredient>,
): Promise<unknown> =>
  ana
    .put(`/api/recipes/${recipe.id}`)
    .send(recipeInput(recipe.name, portions, ingredients))
    .expect(200);

const addedStore = async (name: string): Promise<Store> =>
  storeSchema.parse((await ana.post('/api/stores').send({ name })).body);

const addedMenuId = async (): Promise<string> => {
  const response = await ana
    .post('/api/menus')
    .send({ startDate: '2026-12-24', endDate: '2026-12-31' });
  return menuSchema.parse(response.body).id;
};

const addedDishId = async (menuId: string, recipe: Recipe, portions?: number): Promise<string> => {
  const response = await ana.post(`/api/menus/${menuId}/dishes`).send({ recipeId: recipe.id });
  const { id } = menuDishSchema.parse(response.body);
  if (portions !== undefined) {
    await ana.patch(`/api/menus/${menuId}/dishes/${id}`).send({ portions }).expect(200);
  }
  return id;
};

const listOf = async (menuId: string, agent: Agent = ana): Promise<Array<ListLine>> =>
  listLineSchema.array().parse((await agent.get(`/api/menus/${menuId}/list`)).body);

const linesByName = async (menuId: string) =>
  Object.fromEntries((await listOf(menuId)).map((line) => [line.name, line]));

const idsOf = async (menuId: string) =>
  Object.fromEntries((await listOf(menuId)).map(({ name, id }) => [name, id]));

const need = (amounts: Partial<ListLine['need']>): ListLine['need'] => ({
  g: null,
  ml: null,
  pcs: null,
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
  const storeA = await addedStore('Store A');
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
  const pizza = await addedRecipe('Pizza', 4, [
    [pizzaFlour, 500, 'g'],
    [tomatoes, 400, 'g'],
    [salt],
  ]);
  const pancakes = await addedRecipe('Pancakes', 4, [
    [regularFlour, 300, 'g'],
    [milk, 500, 'ml'],
    [eggs, 2, 'pcs'],
  ]);
  const salad = await addedRecipe('Salad', 2, [[tomatoes, 300, 'g']]);
  const menuId = await addedMenuId();
  const pizzaDishId = await addedDishId(menuId, pizza, 6);
  const pancakesDishId = await addedDishId(menuId, pancakes, 6);
  const saladDishId = await addedDishId(menuId, salad, 4);
  return { ...products, pizza, salad, menuId, pizzaDishId, pancakesDishId, saladDishId };
};

describe('GET /api/menus/:id/list', () => {
  it('is empty for a menu without dishes', async () => {
    const response = await ana.get(`/api/menus/${await addedMenuId()}/list`);

    expect([response.status, response.body]).toEqual([200, []]);
  });

  it('lists the worked example of US-08 alphabetically', async () => {
    const { menuId, storeA } = await addExample();
    const inStoreA = { kind: 'store', store: storeA };
    const pack = { amount: 1, unit: 'kg' };

    const lines = await listOf(menuId);

    expect(lines.map(({ id: _id, ...line }) => line)).toEqual([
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
    const bread = await addedRecipe('Bread', 2, [[flour, 1, 'kg']]);
    const cake = await addedRecipe('Cake', 1, [[flour, 2, 'pcs']]);
    const menuId = await addedMenuId();
    await addedDishId(menuId, bread);
    await addedDishId(menuId, bread, 1);
    await addedDishId(menuId, cake);

    const lines = await listOf(menuId);

    expect(lines.map((line) => line.need)).toEqual([need({ g: 1500, pcs: 2 })]);
  });

  it('saves a recipe and a list with a huge amount', async () => {
    const flour = await addedProduct(ana);
    const huge = await addedRecipe('Feast', 1, [[flour, 1, 'g']]);
    const menuId = await addedMenuId();
    await addedDishId(menuId, huge, 1000);

    await editRecipe(huge, 1, [[flour, 999_999, 'kg']]);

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

    await addedDishId(menuId, salad);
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

  it('leaves the list alone when a day is assigned or the dates change', async () => {
    const { menuId, pizzaDishId } = await addExample();
    const before = await listOf(menuId);
    const { frames } = await watchEvents(app, events, demoUser.email);

    await ana
      .patch(`/api/menus/${menuId}/dishes/${pizzaDishId}`)
      .send({ day: '2026-12-25' })
      .expect(200);
    await ana
      .put(`/api/menus/${menuId}`)
      .send({ startDate: '2027-01-01', endDate: '2027-01-02' })
      .expect(200);

    expect(await listOf(menuId)).toEqual(before);
    expect(listFrames(frames)).toEqual([]);
  });

  it('empties the list with the last dish', async () => {
    const flour = await addedProduct(ana);
    const menuId = await addedMenuId();
    const dishId = await addedDishId(menuId, await addedRecipe('Bread', 1, [[flour]]));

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
    const secondMenuId = await addedMenuId();
    await addedDishId(secondMenuId, salad);
    const untouchedMenuId = await addedMenuId();
    const before = await idsOf(menuId);
    const { frames } = await watchEvents(app, events, demoUser.email);

    await editRecipe(salad, 4, [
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
    await addedRecipe('Toast', 1, [[await addedProduct(ana, { name: 'Bread' })]]);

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
    const mixed = await addedRecipe('Mixed', 3, [
      [pizzaFlour, 2, 'pcs'],
      [milk, 1, 'tbsp'],
      [salt, 0.001, 'kg'],
      [eggs],
    ]);
    const thinned = await addedRecipe('Thinned', 1000, [[milk, 0.001, 'ml']]);
    const otherRecipe = await addedRecipe('Other', 2, [[milk, 1.5, 'l'], [salt, 1, 'tsp'], [eggs]]);
    const secondMenuId = await addedMenuId();
    await inSequence([mixed, mixed, otherRecipe, salad], async (recipe) => {
      await addedDishId(menuId, recipe);
    });
    await addedDishId(secondMenuId, thinned, 1);
    await addedDishId(secondMenuId, await addedRecipe('Taste', 1, [[salt]]));
    await addedMenuId();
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
