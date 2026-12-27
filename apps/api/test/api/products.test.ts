import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { demoUser, productSchema, storeSchema, type Store } from '@grocery-planner/shared';
import { products } from '../../src/db/schema';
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
import {
  addedProduct,
  addProduct,
  productInput,
  productsOf,
  removeStarterProducts,
} from '../support/products';
import { createTestApp } from '../support/test-app';

const events = createEventBus();
const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  events,
});

const update = (agent: Agent, id: string, overrides?: Record<string, unknown>) =>
  agent.put(`/api/products/${id}`).send(productInput(overrides));

const changeSeveral = (agent: Agent, change: Record<string, unknown>) =>
  agent.patch('/api/products/bulk').send(change);

const remove = (agent: Agent, id: string) => deleteThrough(agent, `/api/products/${id}`);

const addedStore = async (agent: Agent, name: string): Promise<Store> =>
  storeSchema.parse((await agent.post('/api/stores').send({ name })).body);

const namesOf = async (agent: Agent): Promise<Array<string>> =>
  (await productsOf(agent)).map((product) => product.name);

let ana: Agent;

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

describe('POST /api/products', () => {
  it('needs only a name and a unit', async () => {
    const response = await addProduct(ana, { name: ' Salt ' });

    expect(response.status).toBe(201);
    expect(productSchema.parse(response.body)).toMatchObject({
      name: 'Salt',
      unit: 'g',
      storeId: null,
      buyFresh: false,
      buyOften: false,
      pack: null,
      brandNote: null,
    });
  });

  it('keeps every field and shows the product to all members of only this household', async () => {
    const store = await addedStore(ana, 'Aldi');
    const fields = {
      storeId: store.id,
      buyFresh: true,
      buyOften: true,
      pack: { amount: 1.005, unit: 'kg' },
      brandNote: 'Caputo, blue pack',
    };

    const product = await addedProduct(ana, fields);

    expect(product).toMatchObject(fields);
    expect(await productsOf(await signInAs(app, benEmail))).toEqual([product]);
    expect(await productsOf(await signInAs(app, cleoEmail))).toEqual([]);
  });

  it.each([
    { name: ' ' },
    { name: 'x'.repeat(101) },
    { unit: 'cup' },
    { unit: undefined },
    { storeId: 'nope' },
    { pack: { amount: 0, unit: 'g' } },
    { pack: { amount: 1 } },
    { pack: { amount: 1, unit: 'l' } },
    { brandNote: 'x'.repeat(201) },
  ])('rejects %j', async (overrides) => {
    const response = await addProduct(ana, overrides);

    expect(response.status).toBe(400);
    expect(codeOf(response)).toBe('VALIDATION_ERROR');
  });

  it('refuses a name that differs only in case, but allows it in another household', async () => {
    await addedProduct(ana, { name: 'Pizza flour' });

    const response = await addProduct(ana, { name: 'PIZZA flour' });

    expect([response.status, codeOf(response)]).toEqual([409, 'PRODUCT_NAME_TAKEN']);
    expect((await addProduct(await signInAs(app, cleoEmail))).status).toBe(201);
  });

  it('keeps "Pizza flour" and "Regular flour" as separate products', async () => {
    await addedProduct(ana, { name: 'Regular flour' });
    await addedProduct(ana, { name: 'Pizza flour' });

    expect(await namesOf(ana)).toEqual(['Pizza flour', 'Regular flour']);
  });
});

describe('PUT /api/products/:id', () => {
  it('changes and clears every field', async () => {
    const store = await addedStore(ana, 'Aldi');
    const product = await addedProduct(ana, {
      storeId: store.id,
      buyFresh: true,
      buyOften: true,
      pack: { amount: 1, unit: 'kg' },
      brandNote: 'Caputo',
    });

    const response = await update(ana, product.id, { name: 'Milk', unit: 'ml' });

    const changed = { id: product.id, ...productInput({ name: 'Milk', unit: 'ml' }) };
    expect(response.status).toBe(200);
    expect(response.body).toEqual(changed);
    expect(await productsOf(ana)).toEqual([changed]);
  });

  it('refuses the name of another product and a pack that does not fit the unit', async () => {
    await addedProduct(ana, { name: 'Milk' });
    const flour = await addedProduct(ana);

    const taken = await update(ana, flour.id, { name: 'milk' });
    const unfit = await update(ana, flour.id, { unit: 'pcs', pack: { amount: 1, unit: 'kg' } });

    expect([taken.status, codeOf(taken)]).toEqual([409, 'PRODUCT_NAME_TAKEN']);
    expect(unfit.status).toBe(400);
    expect(await namesOf(ana)).toEqual(['Milk', 'Pizza flour']);
  });
});

describe('PATCH /api/products/bulk', () => {
  it('sets the store, "buy fresh", "buy often" or several of them, and leaves everything else alone', async () => {
    const store = await addedStore(ana, 'Aldi');
    const eggs = await addedProduct(ana, { name: 'Eggs', brandNote: 'Free range' });
    const milk = await addedProduct(ana, { name: 'Milk', buyFresh: true });
    const rice = await addedProduct(ana, { name: 'Rice' });
    const productIds = [eggs.id, milk.id];

    const response = await changeSeveral(ana, { productIds, storeId: store.id });
    expect(response.status).toBe(204);
    expect(await productsOf(ana)).toEqual([
      { ...eggs, storeId: store.id },
      { ...milk, storeId: store.id },
      rice,
    ]);

    await changeSeveral(ana, { productIds, storeId: null, buyFresh: true });
    expect(await productsOf(ana)).toEqual([{ ...eggs, buyFresh: true }, milk, rice]);

    await changeSeveral(ana, { productIds, buyOften: true });
    expect(await productsOf(ana)).toEqual([
      { ...eggs, buyFresh: true, buyOften: true },
      { ...milk, buyOften: true },
      rice,
    ]);
  });

  it('changes nothing when one product is unknown or belongs to another household', async () => {
    const mine = await addedProduct(ana);
    const theirs = await addedProduct(await signInAs(app, cleoEmail));

    const responses = await Promise.all(
      [theirs.id, unknownId].map((id) =>
        changeSeveral(ana, { productIds: [mine.id, id], buyFresh: true }),
      ),
    );

    expect(responses.map((response) => response.status)).toEqual([404, 404]);
    expect(await productsOf(ana)).toEqual([mine]);
    expect(await productsOf(await signInAs(app, cleoEmail))).toEqual([theirs]);
  });

  it('refuses a store of another household', async () => {
    const theirs = await addedStore(await signInAs(app, cleoEmail), 'Aldi');
    const mine = await addedProduct(ana);

    const response = await changeSeveral(ana, { productIds: [mine.id], storeId: theirs.id });

    expect([response.status, codeOf(response)]).toEqual([409, 'STORE_NOT_FOUND']);
    expect(await productsOf(ana)).toEqual([mine]);
  });

  it.each([
    { productIds: [], buyFresh: true },
    { productIds: [unknownId] },
    { productIds: ['nope'], buyFresh: true },
    { buyFresh: true },
  ])('rejects %j', async (change) => {
    expect((await changeSeveral(ana, change)).status).toBe(400);
  });
});

describe('DELETE /api/products/:id', () => {
  it('deletes a product, whose name can then be used again', async () => {
    const product = await addedProduct(ana);

    expect((await remove(ana, product.id)).status).toBe(204);

    expect(await productsOf(ana)).toEqual([]);
    expect((await addProduct(ana)).status).toBe(201);
  });

  it('keeps the row, which can no longer be changed', async () => {
    const product = await addedProduct(ana);
    await remove(ana, product.id);

    const responses = [
      await remove(ana, product.id),
      await update(ana, product.id),
      await changeSeveral(ana, { productIds: [product.id], buyFresh: true }),
    ];

    expect(responses.map((response) => response.status)).toEqual([404, 404, 404]);
    expect(await database.$count(products)).toBe(1);
  });

  it('is no longer counted by its store', async () => {
    const store = await addedStore(ana, 'Aldi');
    const product = await addedProduct(ana, { storeId: store.id });
    await addedProduct(ana, { name: 'Salt', storeId: store.id });

    await remove(ana, product.id);

    expect((await ana.get('/api/stores')).body).toEqual([{ ...store, productCount: 1 }]);
  });
});

describe('another household', () => {
  it('keeps its products out of reach, as if they were unknown', async () => {
    const product = await addedProduct(await signInAs(app, cleoEmail));

    const responses = await Promise.all([
      update(ana, product.id),
      remove(ana, product.id),
      update(ana, unknownId),
      remove(ana, unknownId),
    ]);

    expect(responses.map((response) => response.status)).toEqual([404, 404, 404, 404]);
    expect(await productsOf(await signInAs(app, cleoEmail))).toEqual([product]);
  });

  it('cannot lend its stores', async () => {
    const theirs = await addedStore(await signInAs(app, cleoEmail), 'Aldi');
    const product = await addedProduct(ana);

    const responses = await Promise.all([
      addProduct(ana, { name: 'Milk', storeId: theirs.id }),
      update(ana, product.id, { storeId: theirs.id }),
      addProduct(ana, { name: 'Milk', storeId: unknownId }),
    ]);

    expect(responses.map(codeOf)).toEqual(Array.from({ length: 3 }, () => 'STORE_NOT_FOUND'));
    expect(await productsOf(ana)).toEqual([product]);
  });

  it('answers 400 for an ID that is not a UUID', async () => {
    expect((await update(ana, 'nope')).status).toBe(400);
    expect((await remove(ana, 'nope')).status).toBe(400);
  });
});

describe('live updates', () => {
  it('tell the same household that products, store counts and recipes changed', async () => {
    const ben = await watchEvents(app, events, benEmail);
    const cleo = await watchEvents(app, events, cleoEmail);

    const product = await addedProduct(ana);
    await update(ana, product.id, { name: 'Milk' });
    await changeSeveral(ana, { productIds: [product.id], buyFresh: true });
    await remove(ana, product.id);

    const once = [changedFrame('products'), changedFrame('stores'), changedFrame('recipes')];
    expect(ben.frames).toEqual([...once, ...once, ...once, ...once]);
    expect(cleo.frames).toEqual([]);
  });
});
