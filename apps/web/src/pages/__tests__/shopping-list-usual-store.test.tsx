import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { apiError } from '@/test-support/api-responses';
import {
  discounter,
  holdWrites,
  listServer,
  saveChange,
  serveList,
  settle,
  type Write,
} from '@/test-support/list-server';
import { oneOffLine, menu, productLine, openShoppingList } from '@/test-support/shopping-list';

const eggs = productLine(1, 'Eggs', { pcs: 3 });
const milk = productLine(2, 'Milk', { ml: 750 });
const soap = oneOffLine(3, 'Soap');

const question = 'Buy Eggs at Store B every time?';

// The server ends the move when the usual store becomes the one of the move.
const saveUsualStore = (write: Write): Response => {
  if (write.request !== 'PATCH /api/products/bulk') {
    return saveChange(write);
  }
  listServer.lines = listServer.lines.map((line) => ({ ...line, movedFrom: null }));
  return new Response(null, { status: 204 });
};

beforeEach(() => {
  serveList([eggs, milk, soap]);
  listServer.answerWrite = saveUsualStore;
});

const click = async (name: string): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name }));
  await settle();
};

const move = async (name: string, target: string): Promise<void> => {
  await click(`More actions for ${name}`);
  await click('Move to another store');
  await click(target);
};

const offer = (name = question) => screen.queryByRole('group', { name });

const anyOffer = () => screen.queryByRole('button', { name: 'Just this list' });

const list = () =>
  screen.getByRole('textbox', { name: 'Add to the list' }).closest<HTMLElement>('[tabindex]');

const announced = () => screen.getByRole('status').textContent;

const bulkWrites = () =>
  listServer.writes.filter(({ request }) => request === 'PATCH /api/products/bulk');

describe('the offer to make a move permanent', () => {
  it('follows a move of a menu line to a store, and keeps what was announced', async () => {
    await openShoppingList();

    await move('Eggs', 'Store B');

    expect(within(offer()!).getByRole('button', { name: 'Always Store B' })).toBeTruthy();
    expect(announced()).toBe('Eggs moved to Store B');
  });

  it.each([
    ['an extra', 'Soap (extra)', 'Store B'],
    ['a move to Buy fresh', 'Eggs', 'Buy fresh'],
    ['a move to Any store', 'Eggs', 'Any store'],
  ])('is not made for %s', async (_case, name, target) => {
    await openShoppingList();

    await move(name, target);

    expect(anyOffer()).toBeNull();
  });

  it('goes when the line is returned', async () => {
    await openShoppingList();
    await move('Eggs', 'Store B');

    await move('Eggs', 'Store A (usual)');

    expect(anyOffer()).toBeNull();
  });

  it('is replaced by the offer of a newer move', async () => {
    await openShoppingList();
    await move('Eggs', 'Store B');

    await move('Milk', 'Store B');

    expect(offer()).toBeNull();
    expect(offer('Buy Milk at Store B every time?')).toBeTruthy();
  });

  it('sets the usual store, says so and goes, leaving the focus on the list', async () => {
    await openShoppingList();
    await move('Eggs', 'Store B');
    screen.getByRole('button', { name: 'Always Store B' }).focus();

    await click('Always Store B');

    expect(bulkWrites().map(({ body }) => body)).toEqual([
      { productIds: [eggs.productId], storeId: discounter.id, buyFresh: false },
    ]);
    expect(anyOffer()).toBeNull();
    expect(announced()).toBe('Eggs will be on the Store B list from now on');
    expect(document.activeElement).toBe(list());
  });

  it('goes although the list of an ended menu stays as it was', async () => {
    listServer.menu = { ...menu, ended: true };
    listServer.answerWrite = (write) =>
      write.request === 'PATCH /api/products/bulk'
        ? new Response(null, { status: 204 })
        : saveChange(write);
    await openShoppingList();
    await move('Eggs', 'Store B');

    await click('Always Store B');

    expect(anyOffer()).toBeNull();
  });

  it('sends nothing for this list only', async () => {
    await openShoppingList();
    await move('Eggs', 'Store B');
    screen.getByRole('button', { name: 'Just this list' }).focus();

    await click('Just this list');

    expect(anyOffer()).toBeNull();
    expect(bulkWrites()).toEqual([]);
    expect(document.activeElement).toBe(list());
  });

  it('cannot be used twice while saving', async () => {
    const held = holdWrites();
    await openShoppingList();
    await move('Eggs', 'Store B');

    await click('Always Store B');
    await click('Always Store B');
    await click('Just this list');

    expect(bulkWrites()).toHaveLength(1);
    expect(offer()).toBeTruthy();
    await act(async () => held[1]?.answer(new Response(null, { status: 204 })));
  });

  it.each([
    ['NOT_FOUND', 404, 'Not saved. This product was deleted.'],
    ['INTERNAL_ERROR', 500, 'Not saved. Check your connection and try again.'],
  ])('stays and explains %s', async (code, status, message) => {
    listServer.answerWrite = (write) =>
      write.request === 'PATCH /api/products/bulk' ? apiError(status, code) : saveChange(write);
    await openShoppingList();
    await move('Eggs', 'Store B');

    await click('Always Store B');

    expect(within(offer()!).getByRole('alert').textContent).toBe(message);
    listServer.answerWrite = saveUsualStore;
    await click('Always Store B');
    expect(anyOffer()).toBeNull();
  });

  it('stays when a filter no longer shows the line', async () => {
    serveList([{ ...eggs, group: { kind: 'any' }, movedFrom: null }, milk]);
    listServer.answerWrite = saveUsualStore;
    const { router } = await openShoppingList();
    await act(() => router.navigate(`/shopping/${menu.id}?group=any`));

    await move('Eggs', 'Store B');

    expect(screen.queryByText('Eggs')).toBeNull();
    expect(offer()).toBeTruthy();
  });
});
