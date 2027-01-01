import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { demoUser, type Product, type Store } from '@grocery-planner/shared';
import { seedDevelopmentData } from '../../src/db/seed';
import { createEventBus } from '../../src/platform/event-bus';
import { resetAuthTables } from '../support/auth-flow';
import {
  cleoEmail,
  codeOf,
  signInAs,
  unknownId,
  watchEvents,
  type Agent,
} from '../support/household-session';
import {
  addedDishId,
  addedMenuId,
  addedRecipe,
  addedStore,
  asProductLine,
  linesOf,
} from '../support/menus';
import { addedProduct, productsOf, removeStarterProducts } from '../support/products';
import { createTestApp } from '../support/test-app';

const events = createEventBus();
const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  events,
});

let ana: Agent;
let cleo: Agent;
let menuId: string;
let lidl: Store;
let coffee: Product;
let basil: Product;
let soap: Product;

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  await removeStarterProducts(database);
  ana = await signInAs(app, demoUser.email);
  cleo = await signInAs(app, cleoEmail);
  menuId = await addedMenuId(ana);
  lidl = await addedStore(ana, 'Lidl');
  coffee = await addedProduct(ana, {
    name: 'Coffee',
    storeId: lidl.id,
    buyOften: true,
    brandNote: 'Dark',
  });
  basil = await addedProduct(ana, { name: 'Basil', buyFresh: true, buyOften: true });
  soap = await addedProduct(ana, { name: 'Soap', buyOften: true });
});
afterAll(async () => {
  events.closeAll();
  await close();
});

const addSeveral = (
  products: ReadonlyArray<{ id: string }>,
  group: object = { kind: 'any' },
  agent: Agent = ana,
) =>
  agent
    .post(`/api/menus/${menuId}/list/extras`)
    .send({ productIds: products.map(({ id }) => id), group });

const productLines = async () => (await linesOf(ana, menuId)).map(asProductLine);

describe('adding several products to a list', () => {
  it('adds each as an extra without an amount, in its own place or else the given one', async () => {
    const aldi = await addedStore(ana, 'Aldi');
    const { frames } = await watchEvents(app, events, demoUser.email);

    await addSeveral([soap, coffee, basil], { kind: 'store', storeId: aldi.id }).expect(204);

    const extra = { g: null, ml: null, pcs: null, pack: null };
    const added = { isNeeded: false, extra, status: 'open' };
    expect(await productLines()).toMatchObject([
      { ...added, productId: basil.id, group: { kind: 'fresh' } },
      { ...added, productId: coffee.id, group: { store: lidl }, brandNote: 'Dark' },
      { ...added, productId: soap.id, group: { store: aldi } },
    ]);
    expect(frames.filter((frame) => frame.includes('"topic":"list"'))).toHaveLength(1);
  });

  it('leaves out what is already on the list, in any state', async () => {
    const recipe = await addedRecipe(ana, 'Pesto', 1, [[basil, 20, 'g']]);
    await addedDishId(ana, menuId, recipe);
    await addSeveral([coffee]).expect(204);
    const coffeeLine = (await productLines()).find(({ productId }) => productId === coffee.id);
    await ana.patch(`/api/list-items/${coffeeLine?.id}`).send({ status: 'taken' }).expect(200);
    const before = await productLines();

    await addSeveral([coffee, basil, soap, soap]).expect(204);
    await addSeveral([coffee, basil, soap]).expect(204);

    const after = await productLines();
    expect(after).toHaveLength(3);
    expect(after).toEqual(expect.arrayContaining(before));
  });

  it('changes neither the products nor, when a mark goes, the list', async () => {
    const before = await productsOf(ana);
    await addSeveral([coffee]).expect(204);
    expect(await productsOf(ana)).toEqual(before);
    const lines = await productLines();

    await ana
      .patch('/api/products/bulk')
      .send({ productIds: [coffee.id], buyOften: false })
      .expect(204);

    expect(await productLines()).toEqual(lines);
  });

  it('puts nothing on a list by itself', async () => {
    expect(await linesOf(ana, await addedMenuId(ana))).toEqual([]);
  });

  it('adds nothing when one product is unknown or of another household', async () => {
    const foreign = await addedProduct(cleo, { name: 'Tea' });

    const responses = await Promise.all(
      [foreign, { id: unknownId }].map((product) => addSeveral([coffee, product]).expect(404)),
    );

    expect(responses.map(codeOf)).toEqual(['PRODUCT_NOT_FOUND', 'PRODUCT_NOT_FOUND']);
    expect(await linesOf(ana, menuId)).toEqual([]);
  });

  it('refuses the store and the menu of another household', async () => {
    const foreign = await addedStore(cleo, 'Spar');
    const tea = await addedProduct(cleo, { name: 'Tea' });

    const store = await addSeveral([soap], { kind: 'store', storeId: foreign.id }).expect(409);
    await addSeveral([tea], { kind: 'any' }, cleo).expect(404);

    expect(codeOf(store)).toBe('STORE_NOT_FOUND');
    expect(await linesOf(ana, menuId)).toEqual([]);
  });

  it('refuses to add nothing', async () => {
    await addSeveral([]).expect(400);
  });
});
