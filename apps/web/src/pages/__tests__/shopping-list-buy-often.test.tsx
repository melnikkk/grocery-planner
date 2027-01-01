import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { announced, click } from '@/test-support/add-field';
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
} from '@/test-support/list-server';
import { product } from '@/test-support/products';
import { menu, oneOffLine, openShoppingList, productLine } from '@/test-support/shopping-list';

const coffee = product(1, 'Coffee', { buyOften: true });
const milk = product(2, 'Milk', { buyOften: true, buyFresh: true });
const soap = product(3, 'Soap', { buyOften: true, storeId: null });
const flour = product(4, 'Flour');

const coffeeLine = productLine(1, 'Coffee', {});
const noAmount = { g: null, ml: null, pcs: null, pack: null };
const flourExtra = productLine(4, 'Flour', {}, { isNeeded: false, extra: noAmount });

const saved = (): Response => new Response(null, { status: 204 });

const open = (): Promise<void> => click('Buy often');

const dialog = () => within(screen.getByRole('dialog', { name: 'Buy often' }));

const box = (name: string) =>
  dialog().getByRole<HTMLInputElement>('checkbox', { name: new RegExp(`^${name}`) });

const tick = (name: string): void => {
  fireEvent.click(box(name));
};

const addButton = () => dialog().getByRole<HTMLButtonElement>('button', { name: /^Add/ });

beforeEach(() => {
  serveList([coffeeLine]);
  listServer.products = [coffee, flour, milk, soap];
  listServer.answerWrite = saved;
});

describe('adding what is bought often', () => {
  it('offers the marked products, and shows those on the list as added', async () => {
    await openShoppingList();

    await open();

    expect(
      dialog()
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Coffee, Store A, On the list', 'Milk, Buy fresh', 'Soap, No store']);
    expect([box('Coffee').checked, box('Coffee').disabled]).toEqual([true, true]);
    expect([box('Milk').checked, box('Milk').disabled]).toEqual([false, false]);
    expect(addButton().disabled).toBe(true);
  });

  it('adds the chosen ones together and announces it', async () => {
    await openShoppingList();
    await open();
    tick('Milk');
    tick('Soap');
    expect(addButton().textContent).toBe('Add 2 products');

    await click('Add 2 products');

    expect(listServer.writes).toEqual([
      {
        request: `POST ${listPath}/extras`,
        body: { productIds: [milk.id, soap.id], group: { kind: 'any' } },
      },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(announced()).toBe('Added 2 products');
  });

  it.each([
    ['the viewed store', discounter.id, { kind: 'store', storeId: discounter.id }],
    ['any store when the viewed one was deleted', 'gone', { kind: 'any' }],
  ])('puts what has no store in %s', async (_case, viewed, group) => {
    const { router } = await openShoppingList();
    await act(() => router.navigate(`/shopping/${menu.id}?group=${viewed}`));
    await open();
    tick('Soap');

    await click('Add 1 product');

    expect(listServer.writes[0]?.body).toEqual({ productIds: [soap.id], group });
  });

  it('leaves out what someone else has added in the meantime', async () => {
    const { client } = await openShoppingList();
    await open();
    tick('Milk');
    tick('Soap');

    listServer.lines = [coffeeLine, productLine(2, 'Milk', {})];
    await act(() => client.invalidateQueries());

    expect(box('Milk').disabled).toBe(true);
    await click('Add 1 product');
    expect(listServer.writes[0]?.body).toMatchObject({ productIds: [soap.id] });
  });

  it('keeps the choice and explains a failure', async () => {
    listServer.answerWrite = () => apiError(404, 'PRODUCT_NOT_FOUND');
    await openShoppingList();
    await open();
    tick('Soap');

    await click('Add 1 product');

    expect(dialog().getByRole('alert').textContent).toBe(
      'Not saved. One of these products was deleted. Try again.',
    );
    expect(box('Soap').checked).toBe(true);
  });

  it('cannot be sent twice', async () => {
    const held = holdWrites();
    await openShoppingList();
    await open();
    tick('Soap');

    await click('Add 1 product');
    expect(addButton().disabled).toBe(true);

    await act(async () => held[0]?.answer(saved()));
    await settle();
    expect(held).toHaveLength(1);
  });

  it('says how to mark products when there are none', async () => {
    listServer.products = [flour];
    await openShoppingList();

    await open();

    expect(dialog().getByText(/Nothing here yet/)).toBeTruthy();
    expect(dialog().getByRole('link', { name: 'Products' }).getAttribute('href')).toBe('/products');
    expect(dialog().getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });
});

describe('marking what is on the list', () => {
  it.each(['open', 'taken', 'at_home'] as const)('marks an extra that is %s', async (status) => {
    serveList([{ ...flourExtra, status }]);
    listServer.products = [flour];
    listServer.answerWrite = saved;
    await openShoppingList();
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Flour', hidden: true }));

    await click('Mark as “buy often”');

    expect(listServer.writes).toEqual([
      { request: 'PATCH /api/products/bulk', body: { productIds: [flour.id], buyOften: true } },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(announced()).toBe('Flour is marked as “buy often”');
  });

  it('removes the mark of a marked product', async () => {
    serveList([flourExtra]);
    listServer.products = [{ ...flour, buyOften: true }];
    listServer.answerWrite = saved;
    await openShoppingList();
    await click('More actions for Flour');

    await click('Remove “buy often” mark');

    expect(listServer.writes[0]?.body).toEqual({ productIds: [flour.id], buyOften: false });
    expect(announced()).toBe('Flour is no longer marked as “buy often”');
  });

  it('is not offered for a line that only the menu needs', async () => {
    await openShoppingList();

    await click('More actions for Coffee');

    expect(screen.queryByRole('button', { name: /buy often” mark|Mark as/ })).toBeNull();
  });

  it('explains a failure', async () => {
    serveList([flourExtra]);
    listServer.products = [flour];
    await openShoppingList();
    await click('More actions for Flour');

    await click('Mark as “buy often”');

    expect(screen.getByRole('alert').textContent).toContain('Not saved');
  });

  it('saves a one-off item as a marked product in one action', async () => {
    const napkins = oneOffLine(5, 'Napkins', { group: { kind: 'store', store: market } });
    serveList([napkins]);
    listServer.answerWrite = () => {
      const line = productLine(5, 'Napkins', {}, { isNeeded: false, extra: noAmount });
      save(line);
      return json(200, line);
    };
    await openShoppingList();
    await click('More actions for Napkins');

    await click('Save as “buy often”');

    expect(listServer.writes).toEqual([
      { request: `POST /api/list-items/${napkins.id}/product`, body: { buyOften: true } },
    ]);
    expect(announced()).toBe('Napkins was saved to Products as “buy often”');
  });
});
