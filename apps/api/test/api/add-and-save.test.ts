import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { demoUser, listLineSchema, type ListLine, type Product } from '@grocery-planner/shared';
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
import { addedMenuId, addedStore, asProductLine, linesOf } from '../support/menus';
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

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  await removeStarterProducts(database);
  ana = await signInAs(app, demoUser.email);
  cleo = await signInAs(app, cleoEmail);
  menuId = await addedMenuId(ana);
});
afterAll(async () => {
  events.closeAll();
  await close();
});

const anyStore = { kind: 'any' };
const inStore = (storeId: string) => ({ kind: 'store', storeId });
const grams = (amount: number) => ({ amount, unit: 'g' });

const postNew = (
  name: string,
  quantity: object | null = null,
  group: object = anyStore,
  agent: Agent = ana,
  menu = menuId,
) => agent.post(`/api/menus/${menu}/list/products`).send({ name, quantity, group });

const added = async (...input: Parameters<typeof postNew>): Promise<ListLine> =>
  listLineSchema.parse((await postNew(...input).expect(201)).body);

const onlyProduct = async (): Promise<Product> => {
  const [product, ...others] = await productsOf(ana);
  if (product === undefined || others.length > 0) {
    throw new Error('There is not exactly one product');
  }
  return product;
};

const topicsOf = (frames: ReadonlyArray<string>) =>
  ['list', 'products', 'stores', 'recipes'].filter((topic) =>
    frames.some((frame) => frame.includes(`"topic":"${topic}"`)),
  );

describe('adding a new name and saving it to Products', () => {
  it('creates the product in pieces at the chosen store and puts it on the list', async () => {
    const lidl = await addedStore(ana, 'Lidl');

    const line = await added('Napkins', null, inStore(lidl.id));

    const product = await onlyProduct();
    expect(product).toMatchObject({
      name: 'Napkins',
      unit: 'pcs',
      storeId: lidl.id,
      buyFresh: false,
    });
    expect(line).toMatchObject({
      kind: 'product',
      productId: product.id,
      group: { kind: 'store', store: { id: lidl.id } },
      isNeeded: false,
      extra: { g: null, ml: null, pcs: null, pack: null },
    });
    expect(await linesOf(ana, menuId)).toEqual([line]);
  });

  it('takes the unit of the amount', async () => {
    const line = await added('Flour', grams(500));

    expect(await onlyProduct()).toMatchObject({ unit: 'g', storeId: null });
    expect(asProductLine(line).extra).toEqual({ g: 500, ml: null, pcs: null, pack: null });
  });

  it('keeps a line in Buy fresh without marking the product fresh', async () => {
    const line = await added('Basil', null, { kind: 'fresh' });

    expect(line.group).toEqual({ kind: 'fresh' });
    expect(await onlyProduct()).toMatchObject({ buyFresh: false, storeId: null });
  });

  it('uses a product of the same name in another case without changing it', async () => {
    const lidl = await addedStore(ana, 'Lidl');
    const aldi = await addedStore(ana, 'Aldi');
    const coffee = await addedProduct(ana, { name: 'Coffee', storeId: lidl.id });

    const line = await added('COFFEE', null, inStore(aldi.id));

    expect(line).toMatchObject({
      name: 'Coffee',
      productId: coffee.id,
      group: { kind: 'store', store: { id: lidl.id } },
    });
    expect(await onlyProduct()).toEqual(coffee);
  });

  it('joins the extra of a product that is already on the list', async () => {
    const first = await added('Butter', grams(100));

    const second = await added('butter', grams(250));

    expect(second.id).toBe(first.id);
    expect(asProductLine(second).extra).toEqual({ g: 350, ml: null, pcs: null, pack: null });
    expect(await linesOf(ana, menuId)).toHaveLength(1);
  });

  it('saves nothing for a store that is not the household’s', async () => {
    const foreign = await addedStore(cleo, 'Spar');

    const responses = await Promise.all(
      [foreign.id, unknownId].map((storeId) =>
        postNew('Napkins', null, inStore(storeId)).expect(409),
      ),
    );

    expect(responses.map(codeOf)).toEqual(['STORE_NOT_FOUND', 'STORE_NOT_FOUND']);
    expect(await productsOf(ana)).toEqual([]);
    expect(await linesOf(ana, menuId)).toEqual([]);
  });

  it('announces the list, and the products only when one was created', async () => {
    const { frames } = await watchEvents(app, events, demoUser.email);

    await added('Napkins');
    expect(topicsOf(frames)).toEqual(['list', 'products', 'stores', 'recipes']);

    frames.length = 0;
    await added('napkins');
    expect(topicsOf(frames)).toEqual(['list']);
  });

  it('does not reach another household’s menu', async () => {
    await postNew('Napkins', null, anyStore, cleo).expect(404);

    expect(await productsOf(cleo)).toEqual([]);
    expect(await linesOf(ana, menuId)).toEqual([]);
  });
});
