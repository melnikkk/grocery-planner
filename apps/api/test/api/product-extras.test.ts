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
  dayIn,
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
let butter: Product;
let toast: Recipe;

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  await removeStarterProducts(database);
  ana = await signInAs(app, demoUser.email);
  cleo = await signInAs(app, cleoEmail);
  butter = await addedProduct(ana, { name: 'Butter' });
  toast = await addedRecipe(ana, 'Toast', 1, [[butter, 20, 'g']]);
  menuId = await addedMenuId(ana);
  dishId = await addedDishId(ana, menuId, toast);
});
afterAll(async () => {
  events.closeAll();
  await close();
});

const grams = (amount: number) => ({ amount, unit: 'g' });
const pieces = (amount: number) => ({ amount, unit: 'pcs' });
const packs = (amount: number) => ({ amount, unit: 'pack' });
const g = (amount: number | null) => ({ g: amount, ml: null, pcs: null, pack: null });
const nothing = g(null);

const postItem = (body: object, agent: Agent = ana, menu = menuId) =>
  agent.post(`/api/menus/${menu}/list/items`).send(body);

const extraOf = (
  product: Product,
  quantity: object | null = null,
  group: object = { kind: 'any' },
) => ({ productId: product.id, quantity, group });

const parsed = (body: unknown): ListLine => listLineSchema.parse(body);

const addedExtra = async (
  product: Product,
  quantity: object | null = null,
  group?: object,
): Promise<ListLine> =>
  parsed((await postItem(extraOf(product, quantity, group)).expect(201)).body);

const addedOneOff = async (
  name: string,
  quantity: object | null = null,
  group: object = { kind: 'any' },
): Promise<ListLine> => parsed((await postItem({ name, quantity, group }).expect(201)).body);

const change = (id: string, body: object, agent: Agent = ana) =>
  agent.patch(`/api/list-items/${id}`).send(body);

const tick = (id: string, status = 'taken') => change(id, { status }).expect(200);

const save = (id: string, agent: Agent = ana, buyOften = false) =>
  agent.post(`/api/list-items/${id}/product`).send({ buyOften });

const saved = async (id: string, buyOften = false): Promise<ListLine> =>
  parsed((await save(id, ana, buyOften).expect(200)).body);

const linesNamed = async (name: string, menu = menuId) =>
  (await linesOf(ana, menu)).filter((line) => line.name === name);

// Lines of one name come in no particular order, so the open one is put last.
const butterLines = async () =>
  (await linesNamed('Butter'))
    .map(asProductLine)
    .toSorted(
      (first, second) => Number(first.status === 'open') - Number(second.status === 'open'),
    );

const butterLine = async () => {
  const [line, ...others] = await butterLines();
  if (line === undefined || others.length > 0) {
    throw new Error('The list does not have exactly one butter line');
  }
  return line;
};

const putProduct = (product: Product, overrides: Record<string, unknown>) =>
  ana
    .put(`/api/products/${product.id}`)
    .send(productInput({ name: product.name, ...overrides }))
    .expect(200);

const removeDish = (dish = dishId) =>
  deleteThrough(ana, `/api/menus/${menuId}/dishes/${dish}`).expect(204);

const deleteProduct = (product: Product) =>
  deleteThrough(ana, `/api/products/${product.id}`).expect(204);

const deleteRecipe = (recipe: Recipe) =>
  deleteThrough(ana, `/api/recipes/${recipe.id}`).expect(204);

const endedMenuId = async (): Promise<string> => {
  const day = dayIn('Europe/Warsaw', -10);
  const response = await ana.post('/api/menus').send({ startDate: day, endDate: day });
  return response.body.id;
};

const inStore = (storeId: string) => ({ kind: 'store', storeId });

const sources = () =>
  Promise.all(
    [`/api/menus/${menuId}`, `/api/recipes/${toast.id}`, '/api/products'].map(
      async (path) => (await ana.get(path)).body,
    ),
  );

const framesOf = (frames: ReadonlyArray<string>, topic: string) =>
  frames.filter((frame) => frame.includes(`"topic":"${topic}"`));

describe('adding a product as an extra', () => {
  it('adds a product in one tap to its usual store with its brand note', async () => {
    const lidl = await addedStore(ana, 'Lidl');
    const coffee = await addedProduct(ana, {
      name: 'Coffee',
      storeId: lidl.id,
      brandNote: 'Beans',
    });

    const line = await addedExtra(coffee);

    expect(line).toEqual({
      kind: 'product',
      id: line.id,
      productId: coffee.id,
      name: 'Coffee',
      brandNote: 'Beans',
      pack: null,
      need: nothing,
      isNeeded: false,
      extra: nothing,
      customQuantity: null,
      status: 'open',
      group: { kind: 'store', store: lidl },
      movedFrom: null,
    });
  });

  it('puts a product that is bought fresh in buy fresh', async () => {
    const dill = await addedProduct(ana, { name: 'Dill', buyFresh: true });
    const store = await addedStore(ana, 'Market');

    const line = await addedExtra(dill, null, inStore(store.id));

    expect(line.group).toEqual({ kind: 'fresh' });
  });

  it('keeps the chosen group for a product without a usual place, also when recalculated', async () => {
    const store = await addedStore(ana, 'Market');
    const salt = await addedProduct(ana, { name: 'Salt' });
    const line = await addedExtra(salt, grams(100), inStore(store.id));

    await putProduct(salt, { brandNote: 'Sea' });

    expect(await linesNamed('Salt')).toEqual([
      { ...line, brandNote: 'Sea', group: { kind: 'store', store } },
    ]);
    const soup = await addedRecipe(ana, 'Soup', 1, [[salt, 5, 'g']]);
    await addedDishId(ana, menuId, soup);
    expect(await linesNamed('Salt')).toMatchObject([
      { id: line.id, need: g(5), extra: g(100), group: { kind: 'store', store } },
    ]);
  });

  it('moves a line that only holds an extra when its product is renamed or gets a store', async () => {
    const tea = await addedProduct(ana, { name: 'Tea' });
    const store = await addedStore(ana, 'Market');
    const line = await addedExtra(tea, null);

    await putProduct(tea, { name: 'Green tea', storeId: store.id });

    expect(await linesNamed('Green tea')).toMatchObject([
      { id: line.id, group: { kind: 'store', store } },
    ]);
  });

  it('counts packs for the amount and takes a full pack when ticked', async () => {
    const rice = await addedProduct(ana, { name: 'Rice', pack: { amount: 1, unit: 'kg' } });
    const line = await addedExtra(rice, grams(300));
    expect(line).toMatchObject({ pack: { amount: 1, unit: 'kg' }, extra: g(300) });
    await tick(line.id);

    const again = await addedExtra(rice, grams(700));

    expect(again).toMatchObject({ id: line.id, extra: g(1000), status: 'taken' });
    expect(await linesNamed('Rice')).toHaveLength(1);
  });

  it('joins the line the menu needs', async () => {
    const before = await butterLine();
    const unchanged = await sources();

    const line = await addedExtra(butter, grams(250));

    expect(line).toMatchObject({ id: before.id, need: g(20), isNeeded: true, extra: g(250) });
    expect(await butterLine()).toEqual(line);
    expect(await sources()).toEqual(unchanged);
  });

  it('keeps the extra when the menu stops needing the product and needs it again', async () => {
    await addedExtra(butter, grams(250));

    await removeDish();
    expect(await butterLine()).toMatchObject({ need: nothing, isNeeded: false, extra: g(250) });

    await addedDishId(ana, menuId, toast, 2);
    expect(await butterLine()).toMatchObject({ need: g(40), isNeeded: true, extra: g(250) });
  });

  it('recalculates only the menu part', async () => {
    await addedExtra(butter, grams(250));

    await editRecipe(ana, toast, 1, [[butter, 30, 'g']]);

    expect(await butterLine()).toMatchObject({ need: g(30), extra: g(250) });
  });

  it('adds only what is missing as a new line once the line is taken', async () => {
    const taken = await butterLine();
    await tick(taken.id);

    const line = await addedExtra(butter, grams(250));

    expect(line.id).not.toBe(taken.id);
    expect(line).toMatchObject({ status: 'open', need: nothing, isNeeded: false, extra: g(250) });
    expect(await butterLines()).toMatchObject([
      { id: taken.id, status: 'taken', need: g(20), extra: null },
      { id: line.id },
    ]);
  });

  it('adds a new line beside one that is already at home', async () => {
    const atHome = await butterLine();
    await tick(atHome.id, 'at_home');

    await addedExtra(butter, grams(250));

    expect(await butterLines()).toMatchObject([
      { status: 'at_home', extra: null },
      { status: 'open', extra: g(250), isNeeded: false },
    ]);
  });

  it('merges both parts again when the taken line is unticked', async () => {
    const taken = await butterLine();
    await tick(taken.id);
    await addedExtra(butter, grams(250));

    await change(taken.id, { status: 'open' }).expect(200);

    expect(await butterLine()).toMatchObject({ id: taken.id, need: g(20), extra: g(250) });
  });

  it('works on an ended menu without recalculating it', async () => {
    const ended = await endedMenuId();

    const response = await postItem(extraOf(butter, grams(250)), ana, ended).expect(201);

    expect(parsed(response.body)).toMatchObject({ extra: g(250), isNeeded: false });
    expect(await linesNamed('Butter', ended)).toHaveLength(1);
  });

  it('counts two members adding at the same time', async () => {
    const ben = await signInAs(app, benEmail);

    await Promise.all(
      [ana, ben].map((agent) => postItem(extraOf(butter, grams(100)), agent).expect(201)),
    );

    expect(await butterLine()).toMatchObject({ extra: g(200) });
  });

  it('announces the list', async () => {
    const { frames } = await watchEvents(app, events, demoUser.email);

    await addedExtra(butter);

    expect(framesOf(frames, 'list')).toHaveLength(1);
  });

  it('refuses an unknown, a deleted and a foreign product, and a foreign menu or store', async () => {
    const foreign = await addedProduct(cleo, { name: 'Secret' });
    const gone = await addedProduct(ana, { name: 'Gone' });
    await deleteProduct(gone);
    const store = await addedStore(cleo, 'Elsewhere');

    const products = await Promise.all(
      [{ ...butter, id: unknownId }, gone, foreign].map((product) => postItem(extraOf(product))),
    );
    const otherMenu = await postItem(extraOf(foreign), cleo);
    const otherStore = await postItem(extraOf(butter, null, inStore(store.id)));

    expect(products.map((response) => [response.status, codeOf(response)])).toEqual(
      Array.from({ length: 3 }, () => [404, 'PRODUCT_NOT_FOUND']),
    );
    expect(otherMenu.status).toBe(404);
    expect([otherStore.status, codeOf(otherStore)]).toEqual([409, 'STORE_NOT_FOUND']);
    expect(await linesOf(ana, menuId)).toHaveLength(1);
  });
});

describe('changing the extra of a line', () => {
  it('sets, changes and removes the amount without touching the menu part', async () => {
    const { id } = await addedExtra(butter);

    const set = await change(id, { extra: { quantity: grams(100) } }).expect(200);
    const cleared = await change(id, { extra: { quantity: null } }).expect(200);
    const removed = await change(id, { extra: null }).expect(200);

    expect(parsed(set.body)).toMatchObject({ need: g(20), extra: g(100) });
    expect(parsed(cleared.body)).toMatchObject({ need: g(20), extra: nothing });
    expect(parsed(removed.body)).toMatchObject({ need: g(20), extra: null });
  });

  it('returns a line to any store when its extra is removed', async () => {
    const store = await addedStore(ana, 'Market');
    const salt = await addedProduct(ana, { name: 'Salt' });
    const { id } = await addedExtra(salt, null, inStore(store.id));
    const soup = await addedRecipe(ana, 'Soup', 1, [[salt, 5, 'g']]);
    await addedDishId(ana, menuId, soup);

    const response = await change(id, { extra: null }).expect(200);

    expect(parsed(response.body).group).toEqual({ kind: 'any' });
  });

  it('takes the line off when the menu does not need it', async () => {
    const { id } = await addedExtra(butter, grams(250));
    await removeDish();

    const response = await change(id, { extra: null }).expect(200);

    expect(response.body).toBeNull();
    expect(await linesOf(ana, menuId)).toEqual([]);
  });

  it('keeps a manual amount for the menu part only', async () => {
    const { id } = await addedExtra(butter, grams(250));
    await change(id, { quantity: grams(50) }).expect(200);
    await removeDish();

    const refused = await change(id, { quantity: grams(10) });
    await tick(id);
    await addedExtra(butter, grams(10));

    expect([refused.status, codeOf(refused)]).toEqual([409, 'NOT_NEEDED_BY_MENU']);
    expect(await butterLines()).toMatchObject([
      { status: 'taken', extra: g(250) },
      { status: 'open', extra: g(10) },
    ]);
  });

  it('refuses a line that is taken, has no extra, is a one-off or is foreign', async () => {
    const plain = await butterLine();
    const oneOff = await addedOneOff('Napkins');
    const noExtra = await change(plain.id, { extra: null });
    const onOneOff = await change(oneOff.id, { extra: null });
    await addedExtra(butter);
    const foreign = await change(plain.id, { extra: null }, cleo);
    await tick(plain.id);
    const taken = await change(plain.id, { extra: null });

    expect([noExtra, onOneOff, taken].map(codeOf)).toEqual([
      'NO_EXTRA',
      'NOT_A_PRODUCT_LINE',
      'LINE_NOT_OPEN',
    ]);
    expect(foreign.status).toBe(404);
  });
});

describe('saving a one-off item to Products', () => {
  it('creates a product and keeps the amount and the store of the line', async () => {
    const store = await addedStore(ana, 'Market');
    const item = await addedOneOff('Napkins', { amount: 2, unit: 'kg' }, inStore(store.id));
    const { frames } = await watchEvents(app, events, demoUser.email);

    const line = await saved(item.id);

    const product = (await productsOf(ana)).find(({ name }) => name === 'Napkins');
    expect(product).toMatchObject({
      unit: 'kg',
      storeId: store.id,
      buyFresh: false,
      pack: null,
      brandNote: null,
    });
    expect(line).toMatchObject({
      id: item.id,
      productId: product?.id,
      extra: g(2000),
      isNeeded: false,
      customQuantity: null,
      group: { kind: 'store', store },
      movedFrom: null,
    });
    expect(framesOf(frames, 'list')).toHaveLength(1);
    expect(framesOf(frames, 'products')).toHaveLength(1);
  });

  it('uses pcs and no store for an item without a unit in buy fresh', async () => {
    const item = await addedOneOff('Flowers', null, { kind: 'fresh' });

    const line = await saved(item.id);

    expect(line).toMatchObject({ extra: nothing, group: { kind: 'fresh' } });
    expect((await productsOf(ana)).find(({ name }) => name === 'Flowers')).toMatchObject({
      unit: 'pcs',
      storeId: null,
      buyFresh: false,
    });
  });

  it('links to a product of the same name and leaves it as it is', async () => {
    const lidl = await addedStore(ana, 'Lidl');
    const coffee = await addedProduct(ana, { name: 'Coffee', storeId: lidl.id });
    const item = await addedOneOff('COFFEE');
    const before = await productsOf(ana);
    const { frames } = await watchEvents(app, events, demoUser.email);

    const line = await saved(item.id);

    expect(await productsOf(ana)).toEqual(before);
    expect(line).toMatchObject({
      id: item.id,
      productId: coffee.id,
      name: 'Coffee',
      group: { kind: 'any' },
      movedFrom: { kind: 'store', store: lidl },
    });
    expect(framesOf(frames, 'products')).toHaveLength(0);
  });

  it('marks a new product and an existing one as "buy often" when asked to', async () => {
    const coffee = await addedProduct(ana, { name: 'Coffee', brandNote: 'Dark' });
    const napkins = await addedOneOff('Napkins');
    const item = await addedOneOff('coffee');
    await saved(napkins.id, true);
    const { frames } = await watchEvents(app, events, demoUser.email);

    await saved(item.id, true);

    const products = await productsOf(ana);
    expect(products.find(({ name }) => name === 'Napkins')?.buyOften).toBe(true);
    expect(products.find(({ name }) => name === 'Coffee')).toEqual({ ...coffee, buyOften: true });
    expect(framesOf(frames, 'products')).toHaveLength(1);
  });

  it('keeps the mark of a product when an item is saved without it', async () => {
    const coffee = await addedProduct(ana, { name: 'Coffee', buyOften: true });
    const item = await addedOneOff('Coffee');

    await saved(item.id);

    expect(await productsOf(ana)).toContainEqual(coffee);
  });

  it('keeps a taken item taken, covering its own amount without packs', async () => {
    const eggs = await addedProduct(ana, {
      name: 'Eggs',
      unit: 'pcs',
      pack: { amount: 10, unit: 'pcs' },
    });
    const item = await addedOneOff('eggs', pieces(1.5));
    await tick(item.id);
    const line = await saved(item.id);
    expect(line).toMatchObject({ id: item.id, status: 'taken' });

    const more = await addedExtra(eggs, pieces(2));

    expect(more).toMatchObject({
      status: 'open',
      extra: { g: null, ml: null, pcs: 1.5, pack: null },
    });
  });

  it('adds the amount of an open item to the open line of the product', async () => {
    const open = await butterLine();
    const item = await addedOneOff('butter', grams(250));

    const line = await saved(item.id);

    expect(line).toMatchObject({ id: open.id, need: g(20), extra: g(250) });
    expect(await linesOf(ana, menuId)).toEqual([line]);
  });

  it('refuses a product line and the item of another household', async () => {
    const item = await addedOneOff('Napkins');
    const productLine = await save((await butterLine()).id);
    const foreign = await save(item.id, cleo);

    expect([productLine.status, codeOf(productLine)]).toEqual([409, 'NOT_A_ONE_OFF']);
    expect(foreign.status).toBe(404);
    expect((await productsOf(ana)).map(({ name }) => name)).toEqual(['Butter']);
  });
});

describe('deleting a product that has extras', () => {
  it('turns a line with only an extra into a one-off item with its amount', async () => {
    const rice = await addedProduct(ana, { name: 'Rice' });
    const store = await addedStore(ana, 'Market');
    const line = await addedExtra(rice, grams(1500), inStore(store.id));
    const { frames } = await watchEvents(app, events, demoUser.email);

    await deleteProduct(rice);

    expect(await linesNamed('Rice')).toEqual([
      {
        kind: 'one_off',
        id: line.id,
        name: 'Rice',
        quantity: { amount: 1.5, unit: 'kg' },
        status: 'open',
        group: { kind: 'store', store },
        movedFrom: null,
      },
    ]);
    expect(framesOf(frames, 'list')).toHaveLength(1);
  });

  it('keeps a move and ticks what was at home, also on an ended menu', async () => {
    const rice = await addedProduct(ana, { name: 'Rice' });
    const moved = await addedExtra(rice);
    await change(moved.id, { group: { kind: 'fresh' } }).expect(200);
    const ended = await endedMenuId();
    const old = parsed((await postItem(extraOf(rice), ana, ended).expect(201)).body);
    await tick(old.id, 'at_home');

    await deleteProduct(rice);

    expect(await linesNamed('Rice')).toMatchObject([
      { kind: 'one_off', group: { kind: 'fresh' }, movedFrom: { kind: 'any' }, quantity: null },
    ]);
    expect(await linesNamed('Rice', ended)).toMatchObject([
      { kind: 'one_off', id: old.id, status: 'taken' },
    ]);
  });

  it('gives an extra in several units one item for each', async () => {
    const oil = await addedProduct(ana, { name: 'Oil' });
    await addedExtra(oil, grams(100));
    await addedExtra(oil, pieces(2));
    await addedExtra(oil, packs(1));

    await deleteProduct(oil);

    const items = await linesNamed('Oil');
    const quantities = items.map((item) => item.kind === 'one_off' && item.quantity);
    expect(quantities).toHaveLength(3);
    expect(quantities).toEqual(expect.arrayContaining([grams(100), pieces(2), packs(1)]));
  });

  it('keeps the menu part of a deleted recipe beside the one-off item', async () => {
    const line = await addedExtra(butter, grams(250));
    await tick(line.id);
    await deleteRecipe(toast);

    await deleteProduct(butter);

    const lines = await linesNamed('Butter');
    expect(lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: line.id, kind: 'product', need: g(20), extra: null }),
        expect.objectContaining({ kind: 'one_off', status: 'taken', quantity: grams(250) }),
      ]),
    );
    expect(lines).toHaveLength(2);
  });
});
