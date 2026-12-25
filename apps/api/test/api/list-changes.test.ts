import { readFile } from 'node:fs/promises';
import { asc } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';
import {
  demoUser,
  listLineSchema,
  menuSchema,
  type MenuLine,
  type Product,
  type Recipe,
  type Store,
} from '@grocery-planner/shared';
import { households, listItems } from '../../src/db/schema';
import { seedDevelopmentData } from '../../src/db/seed';
import { createEventBus } from '../../src/platform/event-bus';
import { inSequence } from '../../src/platform/in-sequence';
import { resetAuthTables } from '../support/auth-flow';
import {
  cleoEmail,
  deleteThrough,
  signInAs,
  watchEvents,
  type Agent,
} from '../support/household-session';
import {
  addedDishId,
  addedMenuId,
  addedRecipe,
  addedStore,
  asMenuLine,
  editRecipe,
  linesOf,
} from '../support/menus';
import { addedProduct, productInput, removeStarterProducts } from '../support/products';
import { createTestApp } from '../support/test-app';

const events = createEventBus();
const { app, database, close } = createTestApp({
  databaseUrl: inject('testDatabaseUrl'),
  events,
});

let ana: Agent;
let cleo: Agent;
let menuId: string;
let flour: Product;
let bread: Recipe;
let dishId: string;

beforeEach(async () => {
  events.closeAll();
  await resetAuthTables(database);
  await seedDevelopmentData(database);
  await removeStarterProducts(database);
  ana = await signInAs(app, demoUser.email);
  cleo = await signInAs(app, cleoEmail);
  flour = await addedProduct(ana, { name: 'Flour' });
  // One portion of bread takes 100 g, so the portions of the dish set the need.
  bread = await addedRecipe(ana, 'Bread', 1, [[flour, 100, 'g']]);
  menuId = await addedMenuId(ana);
  dishId = await addedDishId(ana, menuId, bread, 5);
});
afterAll(async () => {
  events.closeAll();
  await close();
});

const portions = (count: number, menu = menuId, dish = dishId) =>
  ana.patch(`/api/menus/${menu}/dishes/${dish}`).send({ portions: count }).expect(200);

const change = (id: string, body: object, agent: Agent = ana) =>
  agent.patch(`/api/list-items/${id}`).send(body);

const changed = async (id: string, body: object) =>
  listLineSchema.nullable().parse((await change(id, body).expect(200)).body);

const menuLines = async (menu = menuId): Promise<Array<MenuLine>> =>
  (await linesOf(ana, menu)).map(asMenuLine);

const amountsOf = ({ status, need, isNeeded }: MenuLine) =>
  `${status} ${need.g ?? '-'}${isNeeded ? '' : ' not needed'}`;

// Status and grams of every line, in a stable order.
const shown = async (menu = menuId): Promise<Array<string>> =>
  (await menuLines(menu)).map(amountsOf).toSorted();

const lineWith = async (status: MenuLine['status'], menu = menuId): Promise<MenuLine> => {
  const line = (await menuLines(menu)).find((found) => found.status === status);
  if (line === undefined) {
    throw new Error(`The list has no ${status} line`);
  }
  return line;
};

const tick = async (status: 'taken' | 'at_home' = 'taken'): Promise<string> => {
  const { id } = await lineWith('open');
  await change(id, { status }).expect(200);
  return id;
};

const removeDish = () => deleteThrough(ana, `/api/menus/${menuId}/dishes/${dishId}`).expect(204);

const changeFlour = (overrides: Record<string, unknown>) =>
  ana
    .put(`/api/products/${flour.id}`)
    .send(productInput({ name: 'Flour', ...overrides }))
    .expect(200);

const withKiloPack = () => changeFlour({ pack: { amount: 1, unit: 'kg' } });

const changeDates = async (startDate: string, endDate: string, menu = menuId) =>
  menuSchema.parse(
    (await ana.put(`/api/menus/${menu}`).send({ startDate, endDate }).expect(200)).body,
  );

const setTimeZone = async (timeZone: string): Promise<void> => {
  await database.update(households).set({ timeZone });
};

const dayIn = (timeZone: string, daysFromToday = 0): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(
    Date.now() + daysFromToday * 24 * 60 * 60 * 1000,
  );

const endMenu = () => changeDates('2020-01-01', '2020-01-07');

const listFrame = `event: changed\ndata: {"topic":"list","menuId":`;

const listFrames = (frames: ReadonlyArray<string>) =>
  frames.filter((frame) => frame.startsWith(listFrame));

describe('the worked examples of US-12', () => {
  it('adds a line for 300 g when 800 g are needed and 500 g are taken', async () => {
    await tick();

    await portions(8);

    expect(await shown()).toEqual(['open 300', 'taken 500']);
  });

  it('adds no line while the pack taken covers the need', async () => {
    await withKiloPack();
    const id = await tick();

    await portions(8);

    expect(await menuLines()).toMatchObject([{ id, status: 'taken', need: { g: 800 } }]);
  });

  it('adds a line for 200 g beyond the pack taken', async () => {
    await withKiloPack();
    await tick();

    await portions(12);

    expect(await shown()).toEqual(['open 200', 'taken 1000']);
    expect((await lineWith('open')).pack).toEqual({ amount: 1, unit: 'kg' });
  });

  it('adds a line for 300 g when 500 g are at home', async () => {
    await tick('at_home');

    await portions(8);

    expect(await shown()).toEqual(['at_home 500', 'open 300']);
  });

  it('removes a line that was not taken when nothing needs it', async () => {
    await removeDish();

    expect(await menuLines()).toEqual([]);
  });
});

describe('a list whose menu has not ended', () => {
  it('follows added and removed dishes, portions, recipes and products', async () => {
    const otherDishId = await addedDishId(ana, menuId, bread, 2);
    expect(await shown()).toEqual(['open 700']);
    await deleteThrough(ana, `/api/menus/${menuId}/dishes/${otherDishId}`).expect(204);
    await portions(6);
    expect(await shown()).toEqual(['open 600']);
    await editRecipe(ana, bread, 2, [[flour, 100, 'g']]);
    expect(await shown()).toEqual(['open 300']);
    await ana
      .put(`/api/products/${flour.id}`)
      .send(productInput({ name: 'Rye flour', brandNote: 'Dark' }))
      .expect(200);
    expect(await menuLines()).toMatchObject([{ name: 'Rye flour', brandNote: 'Dark' }]);
  });

  it('refreshes the product details on taken lines too', async () => {
    const id = await tick();

    await changeFlour({ brandNote: 'Blue pack', buyFresh: true });

    expect(await menuLines()).toMatchObject([
      { id, brandNote: 'Blue pack', group: { kind: 'fresh' } },
    ]);
  });

  it('never changes or removes extras', async () => {
    const extra = await ana
      .post(`/api/menus/${menuId}/list/items`)
      .send({ name: 'Flour', quantity: null, storeId: null })
      .expect(201);

    await portions(8);
    await removeDish();

    expect(await linesOf(ana, menuId)).toEqual([extra.body]);
  });

  it('keeps ticks, marks, moves and edited amounts, and says what the menu needs', async () => {
    const store: Store = await addedStore(ana, 'Market');
    const { id } = await lineWith('open');
    await change(id, { group: { kind: 'store', storeId: store.id } }).expect(200);
    await change(id, { quantity: { amount: 2, unit: 'kg' } }).expect(200);

    await portions(8);

    expect(await menuLines()).toMatchObject([
      {
        id,
        need: { g: 800 },
        customQuantity: { amount: 2, unit: 'kg' },
        group: { kind: 'store', store },
        movedFrom: { kind: 'any' },
      },
    ]);
    await change(id, { status: 'at_home' }).expect(200);
    await portions(25);
    expect(await shown()).toEqual(['at_home 2000', 'open 500']);
    expect(await lineWith('at_home')).toMatchObject({
      id,
      customQuantity: { amount: 2, unit: 'kg' },
      movedFrom: { kind: 'any' },
    });
    expect(await lineWith('open')).toMatchObject({
      customQuantity: null,
      group: { kind: 'any' },
      movedFrom: null,
    });
  });

  it('remembers what was bought while the need falls and rises again', async () => {
    await tick();
    await portions(8);
    await tick();

    await portions(2);
    expect(await shown()).toEqual(['taken 200', 'taken 300 not needed']);
    await portions(8);
    expect(await shown()).toEqual(['taken 300', 'taken 500']);
    await portions(9);
    expect(await shown()).toEqual(['open 100', 'taken 300', 'taken 500']);
  });

  it('keeps a taken line that nothing needs and needs it again with the dish', async () => {
    const id = await tick();

    await removeDish();
    expect(await menuLines()).toMatchObject([{ id, isNeeded: false, need: { g: 500 } }]);

    await addedDishId(ana, menuId, bread, 7);
    expect(await shown()).toEqual(['open 200', 'taken 500']);
  });

  it('removes a line at home that nothing needs', async () => {
    await tick('at_home');

    await removeDish();

    expect(await menuLines()).toEqual([]);
  });

  it('handles a product that becomes "to taste" and gets an amount back', async () => {
    await tick();

    await editRecipe(ana, bread, 1, [[flour]]);
    expect(await shown()).toEqual(['taken -']);
    await editRecipe(ana, bread, 1, [[flour, 120, 'g']]);
    expect(await shown()).toEqual(['open 100', 'taken 500']);
  });

  it('counts an edited amount above the need, and the need above a smaller one', async () => {
    const { id } = await lineWith('open');
    await change(id, { quantity: { amount: 200, unit: 'g' } }).expect(200);
    await tick();

    await portions(5);
    expect(await shown()).toEqual(['taken 500']);
    await portions(6);
    expect(await shown()).toEqual(['open 100', 'taken 500']);
  });

  it('takes the packs from an edited amount', async () => {
    await withKiloPack();
    const { id } = await lineWith('open');
    await change(id, { quantity: { amount: 1.2, unit: 'kg' } }).expect(200);
    await tick();

    await portions(20);
    expect(await shown()).toEqual(['taken 2000']);
    await portions(21);
    expect(await shown()).toEqual(['open 100', 'taken 2000']);
  });

  it('remembers the pack bought when a taken line is marked as at home', async () => {
    await withKiloPack();
    const id = await tick();

    await changed(id, { status: 'at_home' });
    await portions(8);

    expect(await shown()).toEqual(['at_home 800']);
  });

  it('drops the missing amount when a line at home is taken with a pack that covers it', async () => {
    await withKiloPack();
    const id = await tick('at_home');
    await portions(8);
    expect(await shown()).toEqual(['at_home 500', 'open 300']);

    await changed(id, { status: 'taken' });

    expect(await shown()).toEqual(['taken 800']);
  });

  it('does not calculate again what was bought when a tick is sent twice', async () => {
    const id = await tick();
    await portions(8);

    await change(id, { status: 'taken' }).expect(200);

    expect(await shown()).toEqual(['open 300', 'taken 500']);
  });
});

describe('PATCH /api/list-items/:id that reopens a line', () => {
  it.each(['taken', 'at_home'] as const)(
    'combines a %s line with the other open one, keeping its own amount and move',
    async (status) => {
      const { id } = await lineWith('open');
      await change(id, { group: { kind: 'fresh' } }).expect(200);
      await change(id, { quantity: { amount: 450, unit: 'g' } }).expect(200);
      await tick(status);
      await portions(8);
      const other = await lineWith('open');
      await change(other.id, { quantity: { amount: 1, unit: 'kg' } }).expect(200);

      const line = await changed(id, { status: 'open' });

      expect(line).toMatchObject({
        id,
        status: 'open',
        need: { g: 800 },
        customQuantity: { amount: 450, unit: 'g' },
        group: { kind: 'fresh' },
        movedFrom: { kind: 'any' },
      });
      expect(await menuLines()).toEqual([line]);
    },
  );

  it('keeps the need of a line without another open one', async () => {
    const id = await tick();

    expect(await changed(id, { status: 'open' })).toMatchObject({ id, need: { g: 500 } });
  });

  it('answers null when the others already cover the need', async () => {
    await tick();
    await portions(8);
    const id = await tick();
    await portions(5);
    const { frames } = await watchEvents(app, events, demoUser.email);

    expect(await changed(id, { status: 'open' })).toBeNull();

    expect(await shown()).toEqual(['taken 500']);
    expect(listFrames(frames)).not.toEqual([]);
  });

  it('answers null when nothing needs the product', async () => {
    const id = await tick();
    await removeDish();

    expect(await changed(id, { status: 'open' })).toBeNull();

    expect(await menuLines()).toEqual([]);
  });
});

describe('a list whose menu has ended', () => {
  it('says so, and follows no change of dishes, portions, recipes or products', async () => {
    await tick();
    expect((await endMenu()).ended).toBe(true);
    const before = await menuLines();
    const { frames } = await watchEvents(app, events, demoUser.email);

    await portions(8);
    await addedDishId(ana, menuId, bread);
    await editRecipe(ana, bread, 1, [[flour, 300, 'g']]);
    await changeFlour({ brandNote: 'New', buyFresh: true });
    await ana
      .patch('/api/products/bulk')
      .send({ productIds: [flour.id], buyFresh: true })
      .expect(204);
    await removeDish();
    await changeDates('2020-01-01', '2020-01-08');

    expect(await menuLines()).toEqual(before);
    expect(listFrames(frames)).toEqual([]);
  });

  it('can still be ticked, edited, moved and given extras', async () => {
    await endMenu();
    const { id } = await lineWith('open');

    await change(id, { quantity: { amount: 2, unit: 'kg' } }).expect(200);
    await change(id, { group: { kind: 'fresh' } }).expect(200);
    await change(id, { status: 'taken' }).expect(200);
    await ana
      .post(`/api/menus/${menuId}/list/items`)
      .send({ name: 'Soap', quantity: null, storeId: null })
      .expect(201);

    expect(await linesOf(ana, menuId)).toMatchObject([
      { status: 'taken', group: { kind: 'fresh' } },
      { name: 'Soap' },
    ]);
  });

  it('moves the lines of a deleted store to any store', async () => {
    const store = await addedStore(ana, 'Market');
    await changeFlour({ storeId: store.id });
    await endMenu();

    await deleteThrough(ana, `/api/stores/${store.id}`).expect(204);

    expect(await menuLines()).toMatchObject([{ group: { kind: 'any' } }]);
  });

  it('combines an unticked line with the other open one, and calculates nothing', async () => {
    const id = await tick();
    await portions(8);
    await endMenu();
    await portions(20);

    expect(await changed(id, { status: 'open' })).toMatchObject({ id, need: { g: 800 } });
    expect(await shown()).toEqual(['open 800']);
  });

  it('keeps a reopened line that nothing needs', async () => {
    const id = await tick();
    await removeDish();
    await endMenu();

    expect(await changed(id, { status: 'open' })).toMatchObject({
      id,
      isNeeded: false,
      need: { g: 500 },
    });
  });

  it('catches up when its end date is moved to today or later', async () => {
    await tick();
    await endMenu();
    await portions(8);
    const { frames } = await watchEvents(app, events, demoUser.email);
    await setTimeZone('Etc/GMT+12');

    const menu = await changeDates('2020-01-01', dayIn('Etc/GMT+12'));

    expect(menu.ended).toBe(false);
    expect(await shown()).toEqual(['open 300', 'taken 500']);
    expect(listFrames(frames)).toHaveLength(1);
  });

  // These two zones never have the same date.
  it.each(['Pacific/Kiritimati', 'Etc/GMT+12'])(
    'ends the day after the end date in the household time zone %s',
    async (timeZone) => {
      await setTimeZone(timeZone);

      expect((await changeDates('2020-01-01', dayIn(timeZone, -1))).ended).toBe(true);
      await portions(8);
      expect(await shown()).toEqual(['open 500']);

      expect((await changeDates('2020-01-01', dayIn(timeZone))).ended).toBe(false);
      await portions(9);
      expect(await shown()).toEqual(['open 900']);
    },
  );

  it('is told apart from the current menus of the household', async () => {
    const current = await addedMenuId(ana);
    const currentDishId = await addedDishId(ana, current, bread);
    await endMenu();

    await editRecipe(ana, bread, 1, [[flour, 200, 'g']]);

    expect(await shown()).toEqual(['open 500']);
    expect(await shown(current)).toEqual(['open 200']);
    await portions(3, current, currentDishId);
    expect(await shown(current)).toEqual(['open 600']);
  });
});

describe('another household', () => {
  it('neither sees nor reopens a line, and its changes leave these lists alone', async () => {
    const id = await tick();
    const before = await menuLines();
    const theirFlour = await addedProduct(cleo, { name: 'Flour' });
    const theirMenuId = await addedMenuId(cleo);
    await addedDishId(
      cleo,
      theirMenuId,
      await addedRecipe(cleo, 'Theirs', 1, [[theirFlour, 900, 'g']]),
    );

    await change(id, { status: 'open' }, cleo).expect(404);
    await cleo
      .put(`/api/menus/${menuId}`)
      .send({ startDate: '2099-01-01', endDate: '2099-01-02' })
      .expect(404);

    expect(await menuLines()).toEqual(before);
  });
});

const migration = new URL('../../drizzle/0010_update-lists-with-the-plan.sql', import.meta.url);

const coveredAmounts = () =>
  database
    .select({
      id: listItems.id,
      coveredG: listItems.coveredG,
      coveredMl: listItems.coveredMl,
      coveredPcs: listItems.coveredPcs,
    })
    .from(listItems)
    .orderBy(asc(listItems.id));

describe('the migration that remembers what was bought', () => {
  it('fills the covered amounts as ticking the lines does', async () => {
    const pack = (amount: number, unit: string) => ({ pack: { amount, unit } });
    const eggs = await addedProduct(ana, { name: 'Eggs', unit: 'pcs', ...pack(6, 'pcs') });
    const milk = await addedProduct(ana, { name: 'Milk', unit: 'ml', ...pack(1, 'l') });
    const oil = await addedProduct(ana, { name: 'Oil', unit: 'ml', ...pack(2, 'tbsp') });
    const salt = await addedProduct(ana, { name: 'Salt', ...pack(1, 'kg') });
    const rice = await addedProduct(ana, { name: 'Rice' });
    const sugar = await addedProduct(ana, { name: 'Sugar', ...pack(0.3, 'g') });
    const mixed = await addedRecipe(ana, 'Mixed', 3, [
      [eggs, 2.5, 'pcs'],
      [milk, 1.5, 'l'],
      [oil, 1, 'tbsp'],
      [salt],
      [rice, 1, 'kg'],
      [sugar, 0.9, 'g'],
    ]);
    const amounts: Array<object | null> = [
      null,
      { amount: 7.5, unit: 'pcs' },
      { amount: 100, unit: 'g' },
      { amount: 2, unit: 'tsp' },
    ];
    // Every kind of edited amount is taken and marked as at home, each on its own menu.
    await inSequence(amounts, async (quantity) => {
      await inSequence(['taken', 'at_home'], async (status) => {
        const menu = await addedMenuId(ana);
        await addedDishId(ana, menu, mixed, 4);
        await inSequence(await menuLines(menu), async ({ id }) => {
          if (quantity !== null) {
            await change(id, { quantity }).expect(200);
          }
          await change(id, { status }).expect(200);
        });
      });
    });
    const expected = await coveredAmounts();
    await database.update(listItems).set({ coveredG: null, coveredMl: null, coveredPcs: null });
    const statements = (await readFile(migration, 'utf8')).split('--> statement-breakpoint');
    const fill = statements.find((statement) => statement.includes('UPDATE "list_items"'));

    await database.$client.query(fill ?? '');

    expect(expected.length).toBeGreaterThan(48);
    expect(await coveredAmounts()).toEqual(expected);
  });
});
