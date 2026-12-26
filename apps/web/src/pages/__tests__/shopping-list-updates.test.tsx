import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { queryKeys } from '@/shared/api/query-keys';
import { json } from '@/test-support/api-responses';
import { holdWrites, listServer, serveList, settle } from '@/test-support/list-server';
import { menu, productLine, openShoppingList, shownGroups } from '@/test-support/shopping-list';

const taken = productLine(1, 'Flour', { g: 500 }, { status: 'taken' });
const more = productLine(2, 'Flour', { g: 300 }, { productId: taken.productId });

const notice = 'This menu has ended, so its list no longer updates';

const box = (name: RegExp): HTMLInputElement => screen.getByRole('checkbox', { name });

const tick = async (name: RegExp): Promise<void> => {
  fireEvent.click(box(name));
  await settle();
};

describe('a list that follows its menu', () => {
  it('says that the list of an ended menu no longer updates', async () => {
    serveList([taken]);
    listServer.menu = { ...menu, ended: true };

    await openShoppingList();

    expect(screen.getByText(notice)).toBeTruthy();
  });

  it('says nothing of the kind about a menu that has not ended', async () => {
    serveList([taken]);

    await openShoppingList();

    expect(screen.queryByText(notice)).toBeNull();
  });

  it('marks a line that is no longer needed, without what the menu needs', async () => {
    serveList([{ ...taken, isNeeded: false, customQuantity: { amount: 1, unit: 'kg' as const } }]);

    await openShoppingList();

    expect(shownGroups()).toEqual([['Store A', [['Flour', '1 kg', 'Edited', 'No longer needed']]]]);
  });

  it('does not say that the menu needs an amount of an open line that is not needed', async () => {
    serveList([{ ...taken, status: 'open', isNeeded: false }]);
    await openShoppingList();

    fireEvent.click(screen.getByRole('button', { name: 'More actions for Flour' }));
    fireEvent.click(screen.getByRole('button', { name: 'Change amount' }));

    expect(screen.getByRole('textbox', { name: 'Amount' })).toBeTruthy();
    expect(screen.queryByText(/The menu needs/)).toBeNull();
  });

  it('shows a new line next to the taken one of the same product, told apart by amount', async () => {
    serveList([taken]);
    const { client } = await openShoppingList();

    listServer.lines = [taken, more];
    await act(() => client.invalidateQueries({ queryKey: queryKeys.list(menu.id) }));
    await settle();

    expect(box(/Flour.*500 g/).checked).toBe(true);
    expect(box(/Flour.*300 g/).checked).toBe(false);
    expect(
      screen.getByRole('button', { name: 'More actions for Flour', description: /300 g/ }),
    ).toBeTruthy();
  });

  it('replaces both lines at once when one is unticked, before the list is refetched', async () => {
    serveList([taken, more]);
    const held = holdWrites();
    await openShoppingList();
    await tick(/Flour.*500 g/);
    const merged = { ...taken, status: 'open' as const, need: { ...taken.need, g: 800 } };

    // The refetch never answers, so only the answer of the change can update the list.
    const answered = json(200, merged);
    const stalled = new Promise<Response>(() => undefined);
    const fetchList = fetch;
    globalThis.fetch = (path, init) => (init?.method === 'GET' ? stalled : fetchList(path, init));
    await act(async () => held[0]?.answer(answered));
    await settle();

    expect(shownGroups()).toEqual([['Store A', [['Flour', '800 g']]]]);
    globalThis.fetch = fetchList;
  });

  it('removes a reopened line that nothing needs, without saying it was not saved', async () => {
    const unneeded = { ...taken, isNeeded: false };
    serveList([unneeded, productLine(3, 'Milk', { ml: 750 })]);
    listServer.answerWrite = () => {
      listServer.lines = listServer.lines.filter(({ id }) => id !== unneeded.id);
      return json(200, null);
    };
    await openShoppingList();

    await tick(/Flour/);

    expect(shownGroups()).toEqual([['Store A', [['Milk', '750 ml']]]]);
    expect(screen.queryByText(/was not saved/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps no message for a reopened line that a timed out request had removed', async () => {
    serveList([{ ...taken, isNeeded: false }]);
    listServer.answerWrite = () => {
      listServer.lines = [];
      return new Response(null, { status: 500 });
    };
    await openShoppingList();

    await tick(/Flour/);
    await settle();

    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('refreshes after the dates of its menu are changed', async () => {
    serveList([taken]);
    listServer.answerWrite = () => {
      listServer.lines = [taken, more];
      return json(200, { ...menu, ended: false });
    };
    const { router } = await openShoppingList();
    await act(() => router.navigate(`/menus/${menu.id}/edit`));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await settle();
    await act(() => router.navigate(`/shopping/${menu.id}`));
    await settle();

    expect(
      within(screen.getByRole('region', { name: 'Store A' })).getAllByRole('listitem'),
    ).toHaveLength(2);
  });
});
