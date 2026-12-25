import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  demoUser,
  listLineSchema,
  type GroupTarget,
  type ListLine,
  type Product,
  type Recipe,
  type Store,
} from '@grocery-planner/shared';
import { seedDevelopmentData } from '../../src/db/seed';
import { createEventBus } from '../../src/platform/event-bus';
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
import {
  addedDishId,
  addedMenuId,
  addedRecipe,
  addedStore,
  editRecipe,
  linesOf,
} from '../support/menus';
import { addedProduct, productInput, productsOf, removeStarterProducts } from '../support/products';
import { createTestApp } from '../support/test-app';

const events = createEventBus();
const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  events,
});

let ana: Agent;
let cleo: Agent;
let storeA: Store;
let storeB: Store;
let menuId: string;
let flour: Product;
let bread: Recipe;

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  await removeStarterProducts(database);
  ana = await signInAs(app, demoUser.email);
  cleo = await signInAs(app, cleoEmail);
  storeA = await addedStore(ana, 'Store A');
  storeB = await addedStore(ana, 'Store B');
  flour = await addedProduct(ana, { name: 'Flour', storeId: storeA.id });
  bread = await addedRecipe(ana, 'Bread', 1, [[flour, 500, 'g']]);
  menuId = await addedMenuId(ana);
  await addedDishId(ana, menuId, bread);
});
afterAll(async () => {
  events.closeAll();
  await close();
});

const toStore = (store: Store): GroupTarget => ({ kind: 'store', storeId: store.id });
const inStore = (store: Store) => ({ kind: 'store', store });
const fresh = { kind: 'fresh' } as const;
const any = { kind: 'any' } as const;

const change = (id: string, body: object, agent: Agent = ana) =>
  agent.patch(`/api/list-items/${id}`).send(body);

const move = (id: string, group: object, agent: Agent = ana) => change(id, { group }, agent);

const moved = async (id: string, group: GroupTarget): Promise<ListLine> =>
  listLineSchema.parse((await move(id, group).expect(200)).body);

const lineNamed = async (name: string): Promise<ListLine> => {
  const line = (await linesOf(ana, menuId)).find((found) => found.name === name);
  if (line === undefined) {
    throw new Error(`The list has no ${name} line`);
  }
  return line;
};

const extraInput = (storeId: string | null, name = 'Napkins') => ({
  name,
  quantity: null,
  group: storeId === null ? { kind: 'any' } : { kind: 'store', storeId },
});

const addedExtra = async (storeId: string | null): Promise<ListLine> =>
  listLineSchema.parse(
    (await ana.post(`/api/menus/${menuId}/list/items`).send(extraInput(storeId)).expect(201)).body,
  );

const changeFlour = (overrides: Record<string, unknown>) =>
  ana
    .put(`/api/products/${flour.id}`)
    .send(productInput({ name: 'Flour', storeId: storeA.id, ...overrides }))
    .expect(200);

const renameStore = (store: Store, name: string) =>
  ana.put(`/api/stores/${store.id}`).send({ name }).expect(200);

const deleteStore = (store: Store) => deleteThrough(ana, `/api/stores/${store.id}`).expect(204);

const listFrame = `event: changed\ndata: {"topic":"list","menuId":`;

const listFrames = (frames: ReadonlyArray<string>) =>
  frames.filter((frame) => frame.startsWith(listFrame));

describe('PATCH /api/list-items/:id with a group', () => {
  it('moves a menu line, remembers where it came from and announces the list', async () => {
    const { id } = await lineNamed('Flour');
    const { frames } = await watchEvents(app, events, demoUser.email);

    const line = await moved(id, toStore(storeB));

    expect(line).toMatchObject({ group: inStore(storeB), movedFrom: inStore(storeA) });
    expect(await lineNamed('Flour')).toEqual(line);
    expect(listFrames(frames)).toHaveLength(1);
  });

  it('moves a line again, to buy fresh and any store, and returns it', async () => {
    const { id } = await lineNamed('Flour');
    await moved(id, toStore(storeB));

    expect(await moved(id, fresh)).toMatchObject({ group: fresh, movedFrom: inStore(storeA) });
    expect(await moved(id, any)).toMatchObject({ group: any, movedFrom: inStore(storeA) });
    expect(await moved(id, toStore(storeA))).toMatchObject({
      group: inStore(storeA),
      movedFrom: null,
    });
  });

  it('leaves the usual store of the product unchanged', async () => {
    const before = await productsOf(ana);

    await moved((await lineNamed('Flour')).id, toStore(storeB));

    expect(await productsOf(ana)).toEqual(before);
  });

  it('moves an extra, also to buy fresh', async () => {
    const { id } = await addedExtra(null);

    expect(await moved(id, fresh)).toMatchObject({ group: fresh, movedFrom: any });
    expect(await moved(id, toStore(storeA))).toMatchObject({
      group: inStore(storeA),
      movedFrom: any,
    });
    expect(await moved(id, any)).toMatchObject({ group: any, movedFrom: null });
  });

  it('moves a line at home, and keeps the move through every status', async () => {
    const { id } = await lineNamed('Flour');
    await change(id, { status: 'at_home' }).expect(200);
    const expected = { group: inStore(storeB), movedFrom: inStore(storeA) };

    expect(await moved(id, toStore(storeB))).toMatchObject({ ...expected, status: 'at_home' });
    for (const status of ['open', 'taken', 'open']) {
      // oxlint-disable-next-line no-await-in-loop
      const answer = await change(id, { status }).expect(200);
      expect(answer.body).toMatchObject({ ...expected, status });
    }
  });

  it('refuses to move a taken line', async () => {
    const { id } = await lineNamed('Flour');
    await change(id, { status: 'taken' }).expect(200);

    const response = await move(id, toStore(storeB)).expect(409);

    expect(codeOf(response)).toBe('LINE_TAKEN');
    expect(await lineNamed('Flour')).toMatchObject({ group: inStore(storeA), movedFrom: null });
  });

  it('refuses a store that does not exist or belongs to another household', async () => {
    const { id } = await lineNamed('Flour');
    const foreign = await addedStore(cleo, 'Elsewhere');

    for (const storeId of [unknownId, foreign.id]) {
      // oxlint-disable-next-line no-await-in-loop
      const response = await move(id, { kind: 'store', storeId }).expect(409);
      expect(codeOf(response)).toBe('STORE_NOT_FOUND');
    }
  });

  it('refuses a group that is not one', async () => {
    const { id } = await lineNamed('Flour');

    await move(id, { kind: 'store' }).expect(400);
    await move(id, { kind: 'fresh', storeId: storeB.id }).expect(400);
    await change(id, { group: fresh, status: 'taken' }).expect(400);
  });

  it('does not find the line of another household', async () => {
    const { id } = await lineNamed('Flour');

    await move(id, any, cleo).expect(404);

    expect(await lineNamed('Flour')).toMatchObject({ movedFrom: null });
  });
});

describe('a moved line after a change to the plan', () => {
  beforeEach(async () => {
    await moved((await lineNamed('Flour')).id, toStore(storeB));
  });

  it('stays moved when the list is recalculated', async () => {
    await addedDishId(ana, menuId, bread, 2);
    await editRecipe(ana, bread, 1, [[flour, 800, 'g']]);

    expect(await lineNamed('Flour')).toMatchObject({
      group: inStore(storeB),
      movedFrom: inStore(storeA),
    });
  });

  it('only changes its normal group when the product is edited', async () => {
    await changeFlour({ storeId: null });
    expect(await lineNamed('Flour')).toMatchObject({ group: inStore(storeB), movedFrom: any });

    await changeFlour({ buyFresh: true });
    expect(await lineNamed('Flour')).toMatchObject({ group: inStore(storeB), movedFrom: fresh });
  });

  it('is no longer moved when its product gets that store in a bulk change', async () => {
    await ana
      .patch('/api/products/bulk')
      .send({ productIds: [flour.id], storeId: storeB.id, buyFresh: false })
      .expect(204);

    expect(await lineNamed('Flour')).toMatchObject({ group: inStore(storeB), movedFrom: null });
  });

  it('is no longer marked when its normal group becomes the one it was moved to', async () => {
    await changeFlour({ storeId: storeB.id });
    expect(await lineNamed('Flour')).toMatchObject({ group: inStore(storeB), movedFrom: null });

    await changeFlour({ storeId: storeA.id });
    expect(await lineNamed('Flour')).toMatchObject({ group: inStore(storeA), movedFrom: null });
  });
});

const movedExtraId = async (): Promise<string> => {
  const { id } = await addedExtra(storeA.id);
  await moved(id, toStore(storeB));
  return id;
};

const put = async (id: string, storeId: string | null): Promise<ListLine> =>
  listLineSchema.parse(
    (await ana.put(`/api/list-items/${id}`).send(extraInput(storeId, 'Towels')).expect(200)).body,
  );

describe('editing a moved extra', () => {
  it('keeps the move while its own store is unchanged', async () => {
    const id = await movedExtraId();

    expect(await put(id, storeA.id)).toMatchObject({
      name: 'Towels',
      group: inStore(storeB),
      movedFrom: inStore(storeA),
    });
  });

  it('ends the move when its own store is changed', async () => {
    const id = await movedExtraId();

    expect(await put(id, null)).toMatchObject({ group: any, movedFrom: null });
  });

  it('keeps a move away from buy fresh until another group is chosen', async () => {
    const id = await movedExtraId();
    const editFresh = async (kind: 'fresh' | 'any') =>
      listLineSchema.parse(
        (
          await ana
            .put(`/api/list-items/${id}`)
            .send({ name: 'Basil', quantity: null, group: { kind } })
            .expect(200)
        ).body,
      );
    await editFresh('fresh');
    await move(id, toStore(storeB)).expect(200);

    expect(await editFresh('fresh')).toMatchObject({
      group: inStore(storeB),
      movedFrom: { kind: 'fresh' },
    });
    expect(await editFresh('any')).toMatchObject({ group: any, movedFrom: null });
  });
});

describe('a renamed or deleted store', () => {
  it('announces and shows the new name, whether lines moved there or away', async () => {
    await moved((await lineNamed('Flour')).id, toStore(storeB));
    const { frames } = await watchEvents(app, events, demoUser.email);

    await renameStore(storeB, 'Store C');
    await renameStore(storeA, 'Store D');

    expect(listFrames(frames)).toHaveLength(2);
    expect(await lineNamed('Flour')).toMatchObject({
      group: { kind: 'store', store: { name: 'Store C' } },
      movedFrom: { kind: 'store', store: { name: 'Store D' } },
    });
  });

  it('sends the lines moved to it to any store', async () => {
    await moved((await lineNamed('Flour')).id, toStore(storeB));
    const { frames } = await watchEvents(app, events, demoUser.email);

    await deleteStore(storeB);

    expect(await lineNamed('Flour')).toMatchObject({ group: any, movedFrom: inStore(storeA) });
    expect(listFrames(frames)).toHaveLength(1);
  });

  it('removes the mark of a line moved to it from any store', async () => {
    const { id } = await addedExtra(null);
    await moved(id, toStore(storeB));

    await deleteStore(storeB);

    expect(await lineNamed('Napkins')).toMatchObject({ group: any, movedFrom: null });
  });

  it('gives the lines moved away from it any store as their normal group', async () => {
    await moved((await lineNamed('Flour')).id, toStore(storeB));
    const { id } = await addedExtra(storeA.id);
    await moved(id, any);

    await deleteStore(storeA);

    expect(await lineNamed('Flour')).toMatchObject({ group: inStore(storeB), movedFrom: any });
    expect(await lineNamed('Napkins')).toMatchObject({ group: any, movedFrom: null });
  });
});
