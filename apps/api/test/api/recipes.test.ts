import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  demoUser,
  recipeSchema,
  recipeOverviewSchema,
  type Product,
  type Recipe,
} from '@grocery-planner/shared';
import { products, recipeIngredients, recipes } from '../../src/db/schema';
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
import { addedProduct, productsOf, removeStarterProducts } from '../support/products';
import { createTestApp } from '../support/test-app';

const events = createEventBus();
const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  events,
});

let ana: Agent;
let flour: Product;
let salt: Product;

const recipeInput = (overrides: Record<string, unknown> = {}) => ({
  name: 'Pizza',
  portions: 4,
  sourceUrl: null,
  note: null,
  ingredients: [{ productId: flour.id, quantity: { amount: 500, unit: 'g' } }],
  ...overrides,
});

const addRecipe = (agent: Agent, overrides?: Record<string, unknown>) =>
  agent.post('/api/recipes').send(recipeInput(overrides));

const addedRecipe = async (agent: Agent, overrides?: Record<string, unknown>): Promise<Recipe> =>
  recipeSchema.parse((await addRecipe(agent, overrides)).body);

const recipesOf = async (agent: Agent) =>
  recipeOverviewSchema.array().parse((await agent.get('/api/recipes')).body);

const removeProduct = (agent: Agent, id: string) => deleteThrough(agent, `/api/products/${id}`);

const updateRecipe = (agent: Agent, id: string, overrides?: Record<string, unknown>) =>
  agent.put(`/api/recipes/${id}`).send(recipeInput(overrides));

const removeRecipe = (agent: Agent, id: string) => deleteThrough(agent, `/api/recipes/${id}`);

const recipeOf = async (agent: Agent, id: string): Promise<Recipe> =>
  recipeSchema.parse((await agent.get(`/api/recipes/${id}`)).body);

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  await removeStarterProducts(database);
  ana = await signInAs(app, demoUser.email);
  flour = await addedProduct(ana);
  salt = await addedProduct(ana, { name: 'Salt' });
});
afterAll(async () => {
  events.closeAll();
  await close();
});

describe('POST /api/recipes', () => {
  it('saves every field and keeps the order of the ingredients', async () => {
    const response = await addRecipe(ana, {
      name: ' Pizza ',
      sourceUrl: 'https://example.com/pizza',
      note: 'Rest the dough.\nOvernight.',
      ingredients: [
        { productId: salt.id, quantity: null },
        { productId: flour.id, quantity: { amount: 1.125, unit: 'kg' } },
      ],
    });

    expect(response.status).toBe(201);
    const recipe = recipeSchema.parse(response.body);
    expect(recipe).toEqual({
      id: recipe.id,
      name: 'Pizza',
      portions: 4,
      sourceUrl: 'https://example.com/pizza',
      note: 'Rest the dough.\nOvernight.',
      ingredients: [
        { product: { id: salt.id, name: 'Salt', unit: 'g' }, quantity: null },
        {
          product: { id: flour.id, name: 'Pizza flour', unit: 'g' },
          quantity: { amount: 1.125, unit: 'kg' },
        },
      ],
    });
    expect((await ana.get(`/api/recipes/${recipe.id}`)).body).toEqual(recipe);
  });

  it.each([
    { name: ' ' },
    { name: undefined },
    { portions: 0 },
    { portions: 2.5 },
    { portions: '4' },
    { ingredients: [] },
    { ingredients: [{ productId: 'nope', quantity: null }] },
    { sourceUrl: 'example.com' },
    { sourceUrl: 'javascript:alert(1)' },
    { note: 'x'.repeat(2001) },
  ])('rejects %j', async (overrides) => {
    const response = await addRecipe(ana, overrides);

    expect(response.status).toBe(400);
    expect(codeOf(response)).toBe('VALIDATION_ERROR');
    expect(await recipesOf(ana)).toEqual([]);
  });

  it.each([
    { amount: 0, unit: 'g' },
    { amount: -1, unit: 'g' },
    { amount: 1 },
    { unit: 'g' },
    { amount: 1.0001, unit: 'g' },
  ])('rejects the quantity %j', async (quantity) => {
    const response = await addRecipe(ana, { ingredients: [{ productId: flour.id, quantity }] });

    expect(response.status).toBe(400);
  });

  it('rejects the same product twice', async () => {
    const ingredient = { productId: flour.id, quantity: null };

    const response = await addRecipe(ana, { ingredients: [ingredient, ingredient] });

    expect(response.status).toBe(400);
  });

  it('accepts any unit, whatever the usual unit of the product', async () => {
    const recipe = await addedRecipe(ana, {
      ingredients: [{ productId: flour.id, quantity: { amount: 2, unit: 'tbsp' } }],
    });

    expect(recipe.ingredients[0]?.quantity).toEqual({ amount: 2, unit: 'tbsp' });
  });

  it('refuses a product that is unknown or belongs to another household', async () => {
    const theirs = await addedProduct(await signInAs(app, cleoEmail));

    const responses = await Promise.all(
      [theirs.id, unknownId].map((productId) =>
        addRecipe(ana, {
          ingredients: [
            { productId: flour.id, quantity: null },
            { productId, quantity: null },
          ],
        }),
      ),
    );

    expect(responses.map((response) => [response.status, codeOf(response)])).toEqual([
      [409, 'PRODUCT_NOT_FOUND'],
      [409, 'PRODUCT_NOT_FOUND'],
    ]);
    expect(responses.map((response) => response.body)).toMatchObject(
      [theirs.id, unknownId].map((id) => ({ error: { details: { productIds: [id] } } })),
    );
    expect(await recipesOf(ana)).toEqual([]);
  });
});

describe('GET /api/recipes', () => {
  it('lists the recipes of the household alphabetically, whatever the case', async () => {
    await addedRecipe(ana, { name: 'Zoo cake' });
    await addedRecipe(ana, { name: 'apple pie', portions: 8 });
    await addedRecipe(ana, { name: 'Żurek' });

    const list = await recipesOf(await signInAs(app, benEmail));

    expect(list.map((recipe) => recipe.name)).toEqual(['apple pie', 'Zoo cake', 'Żurek']);
    expect(list[0]?.portions).toBe(8);
  });

  it('names the products of each recipe in order, also the deleted ones', async () => {
    await addedRecipe(ana, { name: 'Bread' });
    await addedRecipe(ana, {
      name: 'Pizza',
      ingredients: [
        { productId: salt.id, quantity: null },
        { productId: flour.id, quantity: null },
      ],
    });
    // The API refuses to delete a product in use, so the row is marked here.
    await database.update(products).set({ deletedAt: new Date() }).where(eq(products.id, salt.id));

    const list = await recipesOf(ana);

    expect(list.map((recipe) => [recipe.name, recipe.productIds])).toEqual([
      ['Bread', [flour.id]],
      ['Pizza', [salt.id, flour.id]],
    ]);
  });

  it('lists only the recipes of the household that asks', async () => {
    await addedRecipe(ana);
    const cleo = await signInAs(app, cleoEmail);
    const rice = await addedProduct(cleo, { name: 'Rice' });
    await addedRecipe(cleo, {
      name: 'Risotto',
      ingredients: [{ productId: rice.id, quantity: null }],
    });

    const list = await recipesOf(cleo);

    expect(list.map((recipe) => [recipe.name, recipe.productIds])).toEqual([
      ['Risotto', [rice.id]],
    ]);
  });
});

describe('another household', () => {
  it('can neither change nor delete a recipe', async () => {
    const recipe = await addedRecipe(ana);
    const cleo = await signInAs(app, cleoEmail);

    const responses = [
      await updateRecipe(cleo, recipe.id, { name: 'Theirs' }),
      await removeRecipe(cleo, recipe.id),
    ];

    expect(responses.map((response) => [response.status, codeOf(response)])).toEqual([
      [404, 'NOT_FOUND'],
      [404, 'NOT_FOUND'],
    ]);
    expect(await recipeOf(ana, recipe.id)).toEqual(recipe);
  });

  it('sees neither the list nor a recipe', async () => {
    const recipe = await addedRecipe(ana);
    const cleo = await signInAs(app, cleoEmail);

    const response = await cleo.get(`/api/recipes/${recipe.id}`);

    expect([response.status, codeOf(response)]).toEqual([404, 'NOT_FOUND']);
    expect(await recipesOf(cleo)).toEqual([]);
  });

  it('answers 404 for an unknown ID and 400 for one that is not a UUID', async () => {
    expect((await ana.get(`/api/recipes/${unknownId}`)).status).toBe(404);
    expect((await ana.get('/api/recipes/nope')).status).toBe(400);
  });
});

describe('PUT /api/recipes/:id', () => {
  it('replaces every field and the ingredients, in their new order', async () => {
    const recipe = await addedRecipe(ana);

    const response = await updateRecipe(ana, recipe.id, {
      name: 'Focaccia',
      portions: 6,
      sourceUrl: 'https://example.com/focaccia',
      note: 'With rosemary.',
      ingredients: [
        { productId: salt.id, quantity: null },
        { productId: flour.id, quantity: { amount: 1.5, unit: 'kg' } },
      ],
    });

    expect(response.status).toBe(200);
    expect(recipeSchema.parse(response.body)).toEqual({
      id: recipe.id,
      name: 'Focaccia',
      portions: 6,
      sourceUrl: 'https://example.com/focaccia',
      note: 'With rosemary.',
      ingredients: [
        { product: { id: salt.id, name: 'Salt', unit: 'g' }, quantity: null },
        {
          product: { id: flour.id, name: 'Pizza flour', unit: 'g' },
          quantity: { amount: 1.5, unit: 'kg' },
        },
      ],
    });
    expect(await recipeOf(await signInAs(app, benEmail), recipe.id)).toEqual(response.body);
    expect(await database.$count(recipeIngredients)).toBe(2);
  });

  it('clears the optional fields', async () => {
    const recipe = await addedRecipe(ana, { sourceUrl: 'https://example.com', note: 'Note' });

    await updateRecipe(ana, recipe.id);

    expect(await recipeOf(ana, recipe.id)).toMatchObject({ sourceUrl: null, note: null });
  });

  it.each([
    { name: ' ' },
    { portions: 0 },
    { ingredients: [] },
    { sourceUrl: 'example.com' },
    { ingredients: [{ productId: unknownId, quantity: { amount: 0, unit: 'g' } }] },
  ])('rejects %j and changes nothing', async (overrides) => {
    const recipe = await addedRecipe(ana);

    const response = await updateRecipe(ana, recipe.id, overrides);

    expect([response.status, codeOf(response)]).toEqual([400, 'VALIDATION_ERROR']);
    expect(await recipeOf(ana, recipe.id)).toEqual(recipe);
  });

  it('refuses a product that does not exist and changes nothing', async () => {
    const recipe = await addedRecipe(ana);
    const theirs = await addedProduct(await signInAs(app, cleoEmail));
    const deleted = await addedProduct(ana, { name: 'Yeast' });
    await removeProduct(ana, deleted.id);
    const productIds = [theirs.id, unknownId, deleted.id];

    const response = await updateRecipe(ana, recipe.id, {
      name: 'Focaccia',
      ingredients: productIds.map((productId) => ({ productId, quantity: null })),
    });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      error: { code: 'PRODUCT_NOT_FOUND', details: { productIds } },
    });
    expect(await recipeOf(ana, recipe.id)).toEqual(recipe);
  });

  it('answers 404 for an unknown or deleted recipe, and 400 for a malformed ID', async () => {
    const recipe = await addedRecipe(ana);
    await removeRecipe(ana, recipe.id);

    const responses = [
      await updateRecipe(ana, unknownId),
      await updateRecipe(ana, recipe.id),
      await updateRecipe(ana, 'nope'),
    ];

    expect(responses.map((response) => response.status)).toEqual([404, 404, 400]);
  });
});

describe('DELETE /api/recipes/:id', () => {
  it('removes the recipe from the list, but keeps its rows', async () => {
    const recipe = await addedRecipe(ana);
    const kept = await addedRecipe(ana, { name: 'Bread' });

    const response = await removeRecipe(await signInAs(app, benEmail), recipe.id);

    expect(response.status).toBe(204);
    expect((await recipesOf(ana)).map(({ id }) => id)).toEqual([kept.id]);
    expect((await ana.get(`/api/recipes/${recipe.id}`)).status).toBe(404);
    expect((await removeRecipe(ana, recipe.id)).status).toBe(404);
    expect(await database.$count(recipes)).toBe(2);
    expect(await database.$count(recipeIngredients)).toBe(2);
  });

  it('lets a product used only in deleted recipes be deleted', async () => {
    const recipe = await addedRecipe(ana);
    const other = await addedRecipe(ana, { name: 'Bread' });
    await removeRecipe(ana, recipe.id);

    expect((await removeProduct(ana, flour.id)).body).toMatchObject({
      error: { details: { recipes: ['Bread'] } },
    });
    await removeRecipe(ana, other.id);
    expect((await removeProduct(ana, flour.id)).status).toBe(204);

    expect((await productsOf(ana)).map(({ id }) => id)).toEqual([salt.id]);
    expect(await database.$count(products)).toBe(2);
    expect(await database.$count(recipeIngredients)).toBe(2);
  });
});

describe('a product used in recipes', () => {
  it('cannot be deleted, and the answer names the recipes alphabetically', async () => {
    await addedRecipe(ana, { name: 'Pizza' });
    await addedRecipe(ana, { name: 'bread' });

    const response = await removeProduct(ana, flour.id);

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      error: { code: 'PRODUCT_IN_USE', details: { recipes: ['bread', 'Pizza'], people: [] } },
    });
    expect((await productsOf(ana)).map((product) => product.id)).toContain(flour.id);
    expect((await removeProduct(ana, salt.id)).status).toBe(204);
  });

  it('looks unknown to another household', async () => {
    await addedRecipe(ana);

    const response = await removeProduct(await signInAs(app, cleoEmail), flour.id);

    expect([response.status, codeOf(response)]).toEqual([404, 'NOT_FOUND']);
  });

  it('is protected by the database too', async () => {
    await addedRecipe(ana);

    await expect(database.delete(products)).rejects.toMatchObject({
      cause: { constraint: 'recipe_ingredients_product_id_products_id_fk' },
    });
    await database.delete(recipes);
    expect(await database.select().from(recipeIngredients)).toEqual([]);
  });

  it('shows its new name in the recipe', async () => {
    const recipe = await addedRecipe(ana);

    await ana.put(`/api/products/${flour.id}`).send({ ...flour, name: 'Tipo 00' });

    const response = await ana.get(`/api/recipes/${recipe.id}`);
    expect(recipeSchema.parse(response.body).ingredients[0]?.product.name).toBe('Tipo 00');
  });
});

describe('live updates', () => {
  it('tell only the same household that recipes changed', async () => {
    const ben = await watchEvents(app, events, benEmail);
    const cleo = await watchEvents(app, events, cleoEmail);

    await addRecipe(ana);

    expect(ben.frames).toEqual([changedFrame('recipes')]);
    expect(cleo.frames).toEqual([]);
  });

  it('announce a changed and a deleted recipe', async () => {
    const recipe = await addedRecipe(ana);
    const ben = await watchEvents(app, events, benEmail);
    const cleo = await watchEvents(app, events, cleoEmail);

    await updateRecipe(ana, recipe.id);
    await removeRecipe(ana, recipe.id);

    // Menus show recipe names and which recipes were deleted, so both changes reach them too.
    expect(ben.frames).toEqual([
      changedFrame('recipes'),
      changedFrame('menus'),
      changedFrame('recipes'),
      changedFrame('menus'),
    ]);
    expect(cleo.frames).toEqual([]);
  });
});
