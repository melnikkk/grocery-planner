import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addField,
  announced,
  click,
  pressEnter,
  suggestionNames,
  typeName,
} from '@/test-support/add-field';
import { apiError, json } from '@/test-support/api-responses';
import {
  discounter,
  holdWrites,
  listPath,
  listServer,
  market,
  save,
  serveList,
  settle,
  type Write,
} from '@/test-support/list-server';
import { product } from '@/test-support/products';
import { oneOffLine, openShoppingList, productLine } from '@/test-support/shopping-list';

const coffee = product(1, 'Coffee', { pack: { amount: 250, unit: 'g' }, brandNote: 'Beans' });
const filters = product(2, 'Coffee filters', { storeId: null });
const basil = product(3, 'Basil', { buyFresh: true });

const noAmount = { g: null, ml: null, pcs: null };
const coffeeLine = productLine(1, 'Coffee', {}, { isNeeded: false, extra: noAmount });
const napkins = product(4, 'Napkins', { unit: 'pcs', storeId: null });

const coffeeButton = /^Coffee, ?Store A/;
const once = (name: string) => new RegExp(`^Add “${name}” just once, ?Enter does this$`);
const andSave = (name: string) =>
  new RegExp(`^Add “${name}” and save to Products, ?Find it here next time$`);

const serveProducts = (answer: () => Promise<Response>): void => {
  const serve = globalThis.fetch;
  vi.stubGlobal('fetch', (path: string, init: RequestInit) =>
    path === '/api/products' && init.method === 'GET' ? answer() : serve(path, init),
  );
};

beforeEach(() => {
  serveList([]);
  listServer.products = [basil, coffee, filters];
  listServer.answerWrite = () => save(coffeeLine);
});

describe('the suggestions of the add field', () => {
  it('are the products that contain the text, with where and how they are bought', async () => {
    await openShoppingList();
    expect(screen.queryByRole('group', { name: 'Suggestions' })).toBeNull();

    typeName(' COF ');

    expect(suggestionNames()).toEqual([
      'Coffee, Store A, 250 g pack',
      'Coffee filters, No store',
      'Add “COF” just once, Enter does this',
      'Add “COF” and save to Products, Find it here next time',
    ]);
    expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
    typeName('bas');
    expect(suggestionNames()[0]).toBe('Basil, Buy fresh');
  });

  it('say which products are on the list, and offer nothing new for an exact name', async () => {
    serveList([coffeeLine]);
    listServer.products = [coffee, filters];
    await openShoppingList();

    typeName('coffee');

    expect(suggestionNames()).toEqual([
      'Coffee, Store A, 250 g pack, On the list',
      'Coffee filters, No store',
    ]);
  });

  it('add a product in one tap, keeping the field ready', async () => {
    await openShoppingList();
    addField().focus();
    typeName('cof');

    await click(coffeeButton);

    expect(listServer.writes).toEqual([
      {
        request: `POST ${listPath}/items`,
        body: { productId: coffee.id, quantity: null, group: { kind: 'any' } },
      },
    ]);
    expect(announced()).toBe('Coffee was added to Store A');
    expect(addField().value).toBe('');
    expect(document.activeElement).toBe(addField());
  });

  it('send the chosen group, for a product without a place of its own', async () => {
    await openShoppingList();
    typeName('filt');
    fireEvent.click(screen.getByRole('radio', { name: discounter.name }));

    await click(/^Coffee filters,/);

    expect(listServer.writes[0]?.body).toMatchObject({
      productId: filters.id,
      group: { kind: 'store', storeId: discounter.id },
    });
  });

  it('choose the product of exactly the typed name on Enter', async () => {
    await openShoppingList();
    typeName(' coffee ');

    await pressEnter();

    expect(listServer.writes[0]?.body).toMatchObject({ productId: coffee.id });
  });

  it('add a one-off item on Enter or on "just once"', async () => {
    listServer.answerWrite = () => save(oneOffLine(5, 'cof'));
    await openShoppingList();
    typeName('cof');
    await pressEnter();
    typeName('cof');

    await click(once('cof'));

    expect(listServer.writes.map(({ body }) => body)).toEqual([
      { name: 'cof', quantity: null, group: { kind: 'any' } },
      { name: 'cof', quantity: null, group: { kind: 'any' } },
    ]);
    expect(announced()).toBe('cof was added to Any store');
  });

  it('cannot add twice while saving', async () => {
    const held = holdWrites();
    await openShoppingList();
    typeName('cof');

    await click(coffeeButton);
    await click(coffeeButton);
    await click(once('cof'));
    await click(andSave('cof'));
    await pressEnter();

    expect(held).toHaveLength(1);
    await act(async () => held[0]?.answer(save(coffeeLine)));
    await settle();
  });

  it.each([
    ['PRODUCT_NOT_FOUND', 404, 'Not saved. This product was deleted.'],
    ['INTERNAL_ERROR', 500, 'Not saved. Check your connection and try again.'],
  ])('keep the text and explain %s, refreshing the products', async (code, status, message) => {
    listServer.answerWrite = () => {
      listServer.products = [basil, filters];
      return apiError(status, code);
    };
    await openShoppingList();
    typeName('cof');

    await click(coffeeButton);

    expect(screen.getByRole('alert').textContent).toBe(message);
    expect(addField().value).toBe('cof');
    expect(screen.queryByRole('button', { name: coffeeButton })).toBeNull();
  });

  it.each([
    ['loading', () => new Promise<Response>(() => {}), 'Loading the products…'],
    ['not available', async () => apiError(500, 'INTERNAL_ERROR'), 'Could not load the products.'],
  ])('still add one-off items while the products are %s', async (_case, answer, text) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    serveProducts(answer);
    listServer.answerWrite = () => save(oneOffLine(5, 'Coffee'));
    await openShoppingList();
    typeName('Coffee');

    // The failed request is tried again before the failure shows.
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    expect(screen.getByText(text, { exact: false })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /save to Products/ })).toBeNull();
    vi.useRealTimers();
    await pressEnter();
    expect(listServer.writes[0]?.body).toMatchObject({ name: 'Coffee' });
  });
});

describe('adding and saving to Products', () => {
  const napkinsLine = productLine(4, 'Napkins', {}, { isNeeded: false, extra: noAmount });
  const saveBoth = (write: Write): Response => {
    if (write.request === 'POST /api/products') {
      listServer.products = [napkins];
      return json(201, napkins);
    }
    return save(napkinsLine);
  };

  it('creates the product in the chosen store and adds it', async () => {
    listServer.answerWrite = saveBoth;
    await openShoppingList();
    typeName(' Napkins ');
    fireEvent.click(screen.getByRole('radio', { name: market.name }));

    await click(andSave('Napkins'));

    expect(listServer.writes).toEqual([
      {
        request: 'POST /api/products',
        body: {
          name: 'Napkins',
          unit: 'pcs',
          storeId: market.id,
          buyFresh: false,
          pack: null,
          brandNote: null,
        },
      },
      {
        request: `POST ${listPath}/items`,
        body: {
          productId: napkins.id,
          quantity: null,
          group: { kind: 'store', storeId: market.id },
        },
      },
    ]);
    expect(announced()).toBe(`Napkins was added to ${market.name}`);
    expect(addField().value).toBe('');
    expect(document.activeElement).toBe(addField());
  });

  it('creates a product without a store for buy fresh', async () => {
    listServer.answerWrite = saveBoth;
    await openShoppingList();
    typeName('Napkins');
    fireEvent.click(screen.getByRole('radio', { name: 'Buy fresh' }));

    await click(andSave('Napkins'));

    expect(listServer.writes[0]?.body).toMatchObject({ storeId: null, buyFresh: false });
    expect(listServer.writes[1]?.body).toMatchObject({ group: { kind: 'fresh' } });
  });

  it.each([
    ['PRODUCT_NAME_TAKEN', 409, 'Not saved. Products already has this name.'],
    ['STORE_NOT_FOUND', 404, 'Not saved. This store was deleted.'],
    ['INTERNAL_ERROR', 500, 'Not saved. Check your connection and try again.'],
  ])('adds nothing when the product is refused with %s', async (code, status, message) => {
    listServer.answerWrite = () => apiError(status, code);
    await openShoppingList();
    typeName('Napkins');

    await click(andSave('Napkins'));

    expect(screen.getByRole('alert').textContent).toBe(message);
    expect(listServer.writes).toHaveLength(1);
    expect(addField().value).toBe('Napkins');
  });

  it('says when only the product was saved, and lets Enter add it', async () => {
    listServer.answerWrite = (write) =>
      write.request === 'POST /api/products' ? saveBoth(write) : apiError(500, 'INTERNAL_ERROR');
    await openShoppingList();
    typeName('Napkins');

    await click(andSave('Napkins'));

    expect(screen.getByRole('alert').textContent).toBe(
      'Napkins was saved to Products, but not added to the list. Press Enter to add it.',
    );
    expect(addField().value).toBe('Napkins');
    listServer.answerWrite = saveBoth;
    await pressEnter();
    expect(listServer.writes.at(-1)?.body).toMatchObject({ productId: napkins.id });
    expect(addField().value).toBe('');
  });
});
