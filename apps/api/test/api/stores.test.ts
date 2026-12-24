import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  demoUser,
  listedStoreSchema,
  storeSchema,
  type ListedStore,
  type Store,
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
import { addedProduct, productsOf, removeStarterProducts } from '../support/products';
import { createTestApp } from '../support/test-app';

const events = createEventBus();
const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  events,
});

const add = (agent: Agent, body: Record<string, unknown>) => agent.post('/api/stores').send(body);

const rename = (agent: Agent, id: string, name: string) =>
  agent.put(`/api/stores/${id}`).send({ name });

const remove = (agent: Agent, id: string) => deleteThrough(agent, `/api/stores/${id}`);

const added = async (agent: Agent, name: string): Promise<Store> =>
  storeSchema.parse((await add(agent, { name })).body);

const storesOf = async (agent: Agent): Promise<Array<ListedStore>> =>
  listedStoreSchema.array().parse((await agent.get('/api/stores')).body);

const namesOf = async (agent: Agent): Promise<Array<string>> =>
  (await storesOf(agent)).map((store) => store.name);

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

describe('GET /api/stores', () => {
  it('starts empty, because no store is created by default', async () => {
    expect(await storesOf(ana)).toEqual([]);
  });

  it('lists stores alphabetically, whatever their case or accents', async () => {
    await added(ana, 'Zoo market');
    await added(ana, 'Żabka');
    await added(ana, 'aldi');
    await added(ana, 'Edeka');

    expect(await namesOf(ana)).toEqual(['aldi', 'Edeka', 'Żabka', 'Zoo market']);
  });

  it('shows the same stores to every member and none to another household', async () => {
    const store = await added(ana, 'Aldi');

    expect(await storesOf(await signInAs(app, benEmail))).toEqual([{ ...store, productCount: 0 }]);
    expect(await storesOf(await signInAs(app, cleoEmail))).toEqual([]);
  });
});

describe('POST /api/stores', () => {
  it('adds a store with a trimmed name', async () => {
    const response = await add(ana, { name: '  Aldi ' });

    expect(response.status).toBe(201);
    expect(storeSchema.parse(response.body).name).toBe('Aldi');
    expect(await namesOf(ana)).toEqual(['Aldi']);
  });

  it.each([{}, { name: '' }, { name: '   ' }, { name: 'x'.repeat(101) }, { name: 7 }])(
    'rejects the invalid body %j',
    async (body) => {
      const response = await add(ana, body);

      expect(response.status).toBe(400);
      expect(codeOf(response)).toBe('VALIDATION_ERROR');
    },
  );

  it.each([
    ['Aldi', 'ALDI'],
    ['Żabka', 'żabka'],
  ])('refuses a second %s written as %s', async (name, sameName) => {
    await add(ana, { name });

    const response = await add(ana, { name: sameName });

    expect(response.status).toBe(409);
    expect(codeOf(response)).toBe('STORE_NAME_TAKEN');
    expect(await namesOf(ana)).toEqual([name]);
  });

  it('allows the same name in another household', async () => {
    await add(ana, { name: 'Aldi' });

    expect((await add(await signInAs(app, cleoEmail), { name: 'Aldi' })).status).toBe(201);
  });
});

describe('PUT /api/stores/:id', () => {
  it('renames a store, also when only the case changes', async () => {
    const store = await added(ana, 'aldi');

    const response = await rename(ana, store.id, 'Aldi');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: store.id, name: 'Aldi' });
    expect(await storesOf(ana)).toEqual([{ id: store.id, name: 'Aldi', productCount: 0 }]);
  });

  it('refuses the name of another store and an empty name', async () => {
    await added(ana, 'Aldi');
    const store = await added(ana, 'Lidl');

    const taken = await rename(ana, store.id, 'aldi');
    const empty = await rename(ana, store.id, ' ');

    expect([taken.status, codeOf(taken)]).toEqual([409, 'STORE_NAME_TAKEN']);
    expect(empty.status).toBe(400);
    expect(await namesOf(ana)).toEqual(['Aldi', 'Lidl']);
  });
});

describe('DELETE /api/stores/:id', () => {
  it('deletes a store', async () => {
    const store = await added(ana, 'Aldi');

    expect((await remove(ana, store.id)).status).toBe(204);

    expect(await storesOf(ana)).toEqual([]);
  });

  it('counts the products that use a store, and leaves them without one', async () => {
    const aldi = await added(ana, 'Aldi');
    const lidl = await added(ana, 'Lidl');
    const milk = await addedProduct(ana, { name: 'Milk', unit: 'ml', storeId: aldi.id });
    const eggs = await addedProduct(ana, { name: 'Eggs', unit: 'pcs', storeId: aldi.id });
    const rice = await addedProduct(ana, { name: 'Rice', storeId: lidl.id });
    expect((await storesOf(ana)).map((store) => store.productCount)).toEqual([2, 1]);

    await remove(ana, aldi.id);

    expect(await productsOf(ana)).toEqual([
      { ...eggs, storeId: null },
      { ...milk, storeId: null },
      rice,
    ]);
  });
});

describe('stores of another household', () => {
  it('cannot be renamed or deleted, and look like unknown ones', async () => {
    const store = await added(await signInAs(app, cleoEmail), 'Aldi');

    const responses = await Promise.all([
      rename(ana, store.id, 'Mine'),
      remove(ana, store.id),
      rename(ana, unknownId, 'Mine'),
      remove(ana, unknownId),
    ]);

    expect(responses.map((response) => response.status)).toEqual([404, 404, 404, 404]);
    expect(await storesOf(await signInAs(app, cleoEmail))).toEqual([{ ...store, productCount: 0 }]);
  });

  it('answers 400 for an ID that is not a UUID', async () => {
    expect((await rename(ana, 'nope', 'Aldi')).status).toBe(400);
    expect((await remove(ana, 'nope')).status).toBe(400);
  });
});

describe('live updates', () => {
  it('tells only the same household about every change', async () => {
    const ben = await watchEvents(app, events, benEmail);
    const cleo = await watchEvents(app, events, cleoEmail);

    const store = await added(ana, 'Aldi');
    await rename(ana, store.id, 'Lidl');
    await remove(ana, store.id);

    expect(ben.frames).toEqual([
      ...Array.from({ length: 3 }, () => changedFrame('stores')),
      changedFrame('products'),
    ]);
    expect(cleo.frames).toEqual([]);
  });
});
