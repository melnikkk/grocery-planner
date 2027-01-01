import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  demoUser,
  listLineSchema,
  type ListLine,
  type Product,
  type Recipe,
} from '@grocery-planner/shared';
import { seedDevelopmentData } from '../../src/db/seed';
import { createEventBus } from '../../src/platform/event-bus';
import { inSequence } from '../../src/platform/in-sequence';
import { resetAuthTables } from '../support/auth-flow';
import {
  benEmail,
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
  asProductLine,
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
let menuId: string;
let dishId: string;
let flour: Product;
let bread: Recipe;

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  await removeStarterProducts(database);
  ana = await signInAs(app, demoUser.email);
  cleo = await signInAs(app, cleoEmail);
  flour = await addedProduct(ana, { name: 'Flour' });
  bread = await addedRecipe(ana, 'Bread', 1, [[flour, 500, 'g']]);
  menuId = await addedMenuId(ana);
  dishId = await addedDishId(ana, menuId, bread);
});
afterAll(async () => {
  events.closeAll();
  await close();
});

const extraInput = (overrides: Record<string, unknown> = {}) => ({
  name: 'Napkins',
  quantity: null,
  group: { kind: 'any' },
  ...overrides,
});

const inStore = (storeId: string) => ({ kind: 'store', storeId });

const addExtra = (overrides?: Record<string, unknown>, agent: Agent = ana, menu = menuId) =>
  agent.post(`/api/menus/${menu}/list/items`).send(extraInput(overrides));

const addedExtra = async (overrides?: Record<string, unknown>): Promise<ListLine> =>
  listLineSchema.parse((await addExtra(overrides).expect(201)).body);

const putExtra = (id: string, overrides?: Record<string, unknown>, agent: Agent = ana) =>
  agent.put(`/api/list-items/${id}`).send(extraInput(overrides));

const change = (id: string, body: object, agent: Agent = ana) =>
  agent.patch(`/api/list-items/${id}`).send(body);

const flourLine = async () => {
  const line = (await linesOf(ana, menuId)).find(({ name }) => name === 'Flour');
  if (line === undefined) {
    throw new Error('The list has no flour line');
  }
  return asProductLine(line);
};

const listFrame = `event: changed\ndata: {"topic":"list","menuId":`;

const listFrames = (frames: ReadonlyArray<string>) =>
  frames.filter((frame) => frame.startsWith(listFrame));

const recalculateEveryWay = async (): Promise<void> => {
  const secondDishId = await addedDishId(ana, menuId, bread, 3);
  await deleteThrough(ana, `/api/menus/${menuId}/dishes/${secondDishId}`).expect(204);
  await editRecipe(ana, bread, 1, [[flour, 800, 'g']]);
  await ana
    .put(`/api/products/${flour.id}`)
    .send(productInput({ name: 'Flour', pack: { amount: 1, unit: 'kg' } }))
    .expect(200);
};

const sources = async () =>
  Promise.all(
    [`/api/menus/${menuId}`, `/api/recipes/${bread.id}`, '/api/products'].map(
      async (path) => (await ana.get(path)).body,
    ),
  );

describe('POST /api/menus/:id/list/items', () => {
  it('adds an extra with only a name to any store, without creating a product', async () => {
    const before = await productsOf(ana);
    const { frames } = await watchEvents(app, events, demoUser.email);

    const line = await addedExtra({ name: '  Napkins  ' });

    expect(line).toEqual({
      kind: 'one_off',
      id: line.id,
      name: 'Napkins',
      quantity: null,
      status: 'open',
      group: { kind: 'any' },
      movedFrom: null,
    });
    expect(await linesOf(ana, menuId)).toContainEqual(line);
    expect(await productsOf(ana)).toEqual(before);
    expect(listFrames(frames)).toHaveLength(1);
  });

  it('keeps the amount as typed and puts the extra in its store', async () => {
    const store = await addedStore(ana, 'Market');
    const quantity = { amount: 1500, unit: 'g' };

    const line = await addedExtra({ quantity, group: inStore(store.id) });

    expect(line).toMatchObject({ quantity, group: { kind: 'store', store } });
  });

  it('puts an extra in buy fresh', async () => {
    const line = await addedExtra({ group: { kind: 'fresh' } });

    expect(line).toMatchObject({ group: { kind: 'fresh' }, movedFrom: null });
    expect(await linesOf(ana, menuId)).toContainEqual(line);
  });

  it('stays separate from a menu line and a product of the same name', async () => {
    const before = await productsOf(ana);

    await addedExtra({ name: 'Flour' });

    const lines = await linesOf(ana, menuId);
    expect(
      lines.map(({ kind }) => kind).toSorted((first, second) => first.localeCompare(second)),
    ).toEqual(['one_off', 'product']);
    expect(lines.map(({ name }) => name)).toEqual(['Flour', 'Flour']);
    expect(await productsOf(ana)).toEqual(before);
  });

  it('is never touched by a recalculation', async () => {
    const extra = await addedExtra({ name: 'Flour', quantity: { amount: 2, unit: 'kg' } });

    await recalculateEveryWay();
    await deleteThrough(ana, `/api/menus/${menuId}/dishes/${dishId}`).expect(204);

    expect(await linesOf(ana, menuId)).toEqual([extra]);
  });

  it.each([
    { name: '   ' },
    { name: 'a'.repeat(101) },
    { quantity: { amount: 0, unit: 'g' } },
    { group: inStore('Market') },
    { group: undefined },
  ])('refuses %o', async (overrides) => {
    const response = await addExtra(overrides);

    expect([response.status, codeOf(response)]).toEqual([400, 'VALIDATION_ERROR']);
  });

  it('refuses an unknown store and the store of another household', async () => {
    const foreign = await addedStore(cleo, 'Elsewhere');

    const answers = await Promise.all(
      [unknownId, foreign.id].map((storeId) => addExtra({ group: inStore(storeId) })),
    );

    expect(answers.map((response) => [response.status, codeOf(response)])).toEqual([
      [409, 'STORE_NOT_FOUND'],
      [409, 'STORE_NOT_FOUND'],
    ]);
    expect(await linesOf(ana, menuId)).toHaveLength(1);
  });

  it('is not found for an unknown menu and the menu of another household', async () => {
    const unknown = await addExtra({}, ana, unknownId);
    const foreign = await addExtra({}, cleo);

    expect([unknown.status, foreign.status]).toEqual([404, 404]);
    expect(await linesOf(ana, menuId)).toHaveLength(1);
  });
});

describe('PUT /api/list-items/:id', () => {
  it('changes an extra, keeps its ID and announces the list', async () => {
    const store = await addedStore(ana, 'Market');
    const { id } = await addedExtra({ quantity: { amount: 1, unit: 'pcs' } });
    const { frames } = await watchEvents(app, events, demoUser.email);

    const response = await putExtra(id, { name: 'Candles', group: inStore(store.id) }).expect(200);

    expect(response.body).toEqual({
      kind: 'one_off',
      id,
      name: 'Candles',
      quantity: null,
      status: 'open',
      group: { kind: 'store', store },
      movedFrom: null,
    });
    expect(await linesOf(ana, menuId)).toContainEqual(response.body);
    expect(listFrames(frames)).toHaveLength(1);
  });

  it('keeps an extra in buy fresh when only its name changes', async () => {
    const group = { kind: 'fresh' };
    const { id } = await addedExtra({ group });

    const response = await putExtra(id, { name: 'Basil', group }).expect(200);

    expect(response.body).toMatchObject({ name: 'Basil', group, movedFrom: null });
  });

  it('refuses a menu line, a foreign store and another household', async () => {
    const extra = await addedExtra();
    const foreign = await addedStore(cleo, 'Elsewhere');

    const productLine = await putExtra((await flourLine()).id);
    const store = await putExtra(extra.id, { group: inStore(foreign.id) });
    const other = await putExtra(extra.id, { name: 'Taken over' }, cleo);
    const unknown = await putExtra(unknownId);

    expect([productLine.status, codeOf(productLine)]).toEqual([409, 'NOT_A_ONE_OFF']);
    expect([store.status, codeOf(store)]).toEqual([409, 'STORE_NOT_FOUND']);
    expect([other.status, unknown.status]).toEqual([404, 404]);
    expect(await linesOf(ana, menuId)).toContainEqual(extra);
  });
});

describe('DELETE /api/list-items/:id', () => {
  it('deletes an extra and announces the list', async () => {
    const { id } = await addedExtra();
    const { frames } = await watchEvents(app, events, demoUser.email);

    await deleteThrough(ana, `/api/list-items/${id}`).expect(204);

    expect((await linesOf(ana, menuId)).map(({ name }) => name)).toEqual(['Flour']);
    expect(listFrames(frames)).toHaveLength(1);
  });

  it('refuses a menu line and another household', async () => {
    const extra = await addedExtra();

    const productLine = await deleteThrough(ana, `/api/list-items/${(await flourLine()).id}`);
    const other = await deleteThrough(cleo, `/api/list-items/${extra.id}`);

    expect([productLine.status, codeOf(productLine)]).toEqual([409, 'NOT_A_ONE_OFF']);
    expect([other.status, codeOf(other)]).toEqual([404, 'NOT_FOUND']);
    expect(await linesOf(ana, menuId)).toHaveLength(2);
  });
});

describe('PATCH /api/list-items/:id', () => {
  it('marks a line as at home and puts it back, however often it is sent', async () => {
    const before = await flourLine();
    const unchanged = await sources();
    const { frames } = await watchEvents(app, events, demoUser.email);

    await change(before.id, { status: 'at_home' }).expect(200);
    const again = await change(before.id, { status: 'at_home' }).expect(200);

    expect(again.body).toEqual({ ...before, status: 'at_home' });
    expect(await flourLine()).toEqual(again.body);
    await change(before.id, { status: 'open' }).expect(200);
    expect(await flourLine()).toEqual(before);
    expect(listFrames(frames)).toHaveLength(3);
    expect(await sources()).toEqual(unchanged);
  });

  it('changes the amount for this list only, and restores the calculated one', async () => {
    const before = await flourLine();
    const unchanged = await sources();
    const quantity = { amount: 1.5, unit: 'kg' };

    const edited = await change(before.id, { quantity }).expect(200);

    expect(edited.body).toEqual({ ...before, customQuantity: quantity });
    expect(await sources()).toEqual(unchanged);
    const restored = await change(before.id, { quantity: null }).expect(200);
    expect(restored.body).toEqual(before);
  });

  it('keeps the ID, the manual amount and at home through every recalculation', async () => {
    const { id } = await flourLine();
    const quantity = { amount: 2, unit: 'kg' };
    await change(id, { quantity }).expect(200);
    await change(id, { status: 'at_home' }).expect(200);

    await recalculateEveryWay();

    expect(await flourLine()).toMatchObject({
      id,
      customQuantity: quantity,
      status: 'at_home',
      need: { g: 800 },
    });
  });

  it('drops a line at home whose product is no longer needed', async () => {
    await change((await flourLine()).id, { status: 'at_home' }).expect(200);

    await deleteThrough(ana, `/api/menus/${menuId}/dishes/${dishId}`).expect(204);

    expect(await linesOf(ana, menuId)).toEqual([]);
  });

  it('changes the amount of a line at home only when it is put back', async () => {
    const { id } = await flourLine();
    const quantity = { amount: 1, unit: 'kg' };
    await change(id, { status: 'at_home' }).expect(200);

    const refused = await change(id, { quantity });

    expect([refused.status, codeOf(refused)]).toEqual([409, 'LINE_NOT_OPEN']);
    expect((await flourLine()).customQuantity).toBeNull();
    await change(id, { status: 'open' }).expect(200);
    await change(id, { quantity }).expect(200);
    expect(await flourLine()).toMatchObject({ status: 'open', customQuantity: quantity });
  });

  it('refuses a status and an amount in one change', async () => {
    const before = await flourLine();

    const response = await change(before.id, { status: 'at_home', quantity: null });

    expect([response.status, codeOf(response)]).toEqual([400, 'VALIDATION_ERROR']);
    expect(await flourLine()).toEqual(before);
  });

  it('refuses an extra, an empty or unknown change and another household', async () => {
    const extra = await addedExtra();
    const { id } = await flourLine();
    const before = await linesOf(ana, menuId);

    const onExtra = await change(extra.id, { status: 'at_home' });
    const empty = await change(id, {});
    const gone = await change(id, { status: 'gone' });
    const other = await change(id, { status: 'at_home' }, cleo);
    const unknown = await change(unknownId, { status: 'at_home' });

    expect([onExtra.status, codeOf(onExtra)]).toEqual([409, 'NOT_A_PRODUCT_LINE']);
    expect([empty.status, gone.status, other.status, unknown.status]).toEqual([400, 400, 404, 404]);
    expect(await linesOf(ana, menuId)).toEqual(before);
  });
});

const lineById = async (id: string) => (await linesOf(ana, menuId)).find((line) => line.id === id);

describe('ticking a line', () => {
  it.each([
    ['a menu line', async () => (await flourLine()).id],
    ['an extra', async () => (await addedExtra()).id],
  ])('takes %s and undoes it, however often it is sent', async (_case, idOf) => {
    const id = await idOf();
    const before = await lineById(id);
    const { frames } = await watchEvents(app, events, demoUser.email);

    await change(id, { status: 'taken' }).expect(200);
    const again = await change(id, { status: 'taken' }).expect(200);

    expect(again.body).toEqual({ ...before, status: 'taken' });
    expect(await lineById(id)).toEqual(again.body);
    await change(id, { status: 'open' }).expect(200);
    expect(await lineById(id)).toEqual(before);
    expect(listFrames(frames)).toHaveLength(3);
  });

  it('allows any status to follow any other', async () => {
    const { id } = await flourLine();

    await inSequence(['taken', 'at_home', 'taken', 'open', 'at_home', 'open'], async (status) => {
      await change(id, { status }).expect(200);
      expect(await flourLine()).toMatchObject({ status });
    });
  });

  it('refuses a changed amount on a taken menu line, and at home or an amount on an extra', async () => {
    const extra = await addedExtra();
    const { id } = await flourLine();
    await change(id, { status: 'taken' }).expect(200);
    await change(extra.id, { status: 'taken' }).expect(200);
    const before = await linesOf(ana, menuId);

    const answers = [
      await change(id, { quantity: { amount: 1, unit: 'kg' } }),
      await change(id, { quantity: null }),
      await change(extra.id, { status: 'at_home' }),
      await change(extra.id, { quantity: null }),
    ];

    expect(answers.map((response) => [response.status, codeOf(response)])).toEqual([
      [409, 'LINE_NOT_OPEN'],
      [409, 'LINE_NOT_OPEN'],
      [409, 'NOT_A_PRODUCT_LINE'],
      [409, 'NOT_A_PRODUCT_LINE'],
    ]);
    expect(await linesOf(ana, menuId)).toEqual(before);
  });

  it('keeps the status of an extra that is edited, and lets it be deleted', async () => {
    const { id } = await addedExtra();
    await change(id, { status: 'taken' }).expect(200);

    const edited = await putExtra(id, { name: 'Candles' }).expect(200);

    expect(edited.body).toMatchObject({ name: 'Candles', status: 'taken' });
    await deleteThrough(ana, `/api/list-items/${id}`).expect(204);
  });

  it('keeps a taken line through every recalculation', async () => {
    const { id } = await flourLine();
    await change(id, { status: 'taken' }).expect(200);

    await recalculateEveryWay();

    expect(await linesOf(ana, menuId)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id,
          status: 'taken',
          need: { g: 500, ml: null, pcs: null, pack: null },
        }),
        expect.objectContaining({
          status: 'open',
          need: { g: 300, ml: null, pcs: null, pack: null },
        }),
      ]),
    );
  });

  it('gives two members the same result, which is the last change', async () => {
    const ben = await signInAs(app, benEmail);
    const { id } = await flourLine();
    const { frames } = await watchEvents(app, events, demoUser.email);

    await change(id, { status: 'taken' }).expect(200);
    await change(id, { status: 'at_home' }, ben).expect(200);
    await Promise.all([
      change(id, { status: 'taken' }).expect(200),
      change(id, { status: 'open' }, ben).expect(200),
    ]);

    expect(await linesOf(ben, menuId)).toEqual(await linesOf(ana, menuId));
    expect(listFrames(frames)).toHaveLength(4);
  });

  it('is not possible for another household', async () => {
    const extra = await addedExtra();
    const { id } = await flourLine();
    const before = await linesOf(ana, menuId);

    const answers = await Promise.all(
      [id, extra.id].map((lineId) => change(lineId, { status: 'taken' }, cleo)),
    );

    expect(answers.map(({ status }) => status)).toEqual([404, 404]);
    expect(await linesOf(ana, menuId)).toEqual(before);
  });
});

describe('a deleted store', () => {
  it('moves its extras to any store', async () => {
    const store = await addedStore(ana, 'Market');
    const extra = await addedExtra({ group: inStore(store.id) });
    const { frames } = await watchEvents(app, events, demoUser.email);

    await deleteThrough(ana, `/api/stores/${store.id}`).expect(204);

    expect(await linesOf(ana, menuId)).toContainEqual({ ...extra, group: { kind: 'any' } });
    expect(listFrames(frames)).toHaveLength(1);
  });
});
