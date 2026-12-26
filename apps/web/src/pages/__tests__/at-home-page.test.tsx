import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { apiError } from '@/test-support/api-responses';
import { listServer, saveStatus, serveList, settle } from '@/test-support/list-server';
import { oneOffLine, menu, productLine, openShoppingList } from '@/test-support/shopping-list';

const eggs = productLine(1, 'Eggs', { pcs: 3 });
const flour = productLine(2, 'Flour', { g: 500 }, { status: 'taken' });
const milk = productLine(3, 'Milk', { ml: 750 }, { status: 'at_home' });
const soap = oneOffLine(4, 'Soap');

beforeEach(() => {
  serveList([eggs, flour, milk, soap]);
});

const openCheck = async (search = '') => {
  const opened = await openShoppingList();
  await act(() => opened.router.navigate(`/shopping/${menu.id}/at-home${search}`));
  await waitFor(() => expect(screen.queryByText(/^Loading/)).toBeNull());
  return opened;
};

// Each row as its name and the text of its button.
const rows = () =>
  screen
    .queryAllByRole('listitem')
    .map((item) => [
      item.querySelector('span span')?.textContent,
      within(item).getAllByRole('button')[0]?.textContent,
    ]);

const click = async (name: string): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name }));
  await settle();
};

const done = () => screen.getByRole('link', { name: /^Done/ });

describe('checking what is at home', () => {
  it('shows the menu lines that are open or at home, with their details', async () => {
    await openCheck();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('What do you have?');
    expect(document.title).toBe('What do you have? | Grocery Planner');
    expect(screen.getByText('Tap what you don’t need to buy.')).toBeTruthy();
    expect(rows()).toEqual([
      ['Eggs', 'Have it'],
      ['Milk', 'At home'],
    ]);
    expect(screen.getByRole('button', { name: 'Have it: Eggs' })).toBeTruthy();
    expect(screen.getByText('3 pcs')).toBeTruthy();
    expect(done().textContent).toBe('Done, 2 left to buy');
  });

  it('marks and undoes with one tap each, without moving the rows', async () => {
    listServer.answerWrite = saveStatus;
    await openCheck();

    await click('Have it: Eggs');
    expect(rows()).toEqual([
      ['Eggs', 'At home'],
      ['Milk', 'At home'],
    ]);
    expect(screen.getByRole('status').textContent).toBe('Eggs moved to Already at home');
    expect(done().textContent).toBe('Done, 1 left to buy');
    await click('At home: Milk, undo');

    expect(rows()).toEqual([
      ['Eggs', 'At home'],
      ['Milk', 'Have it'],
    ]);
    expect(listServer.writes.map(({ body }) => body)).toEqual([
      { status: 'at_home' },
      { status: 'open' },
    ]);
  });

  it('says so when a mark is not saved, and can retry', async () => {
    await openCheck();

    await click('Have it: Eggs');
    expect(screen.getByRole('alert').textContent).toBe('Eggs was not saved');
    expect(rows()[0]).toEqual(['Eggs', 'Have it']);
    listServer.answerWrite = saveStatus;
    await click('Try again to save Eggs');

    expect(rows()[0]).toEqual(['Eggs', 'At home']);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says when nothing is left to buy', async () => {
    listServer.lines = [milk];

    await openCheck();

    expect(done().textContent).toBe('Done, nothing left to buy');
  });

  it('says when there is nothing to check', async () => {
    listServer.lines = [flour, soap];

    await openCheck();

    expect(screen.getByText('There is nothing to check.')).toBeTruthy();
    expect(rows()).toEqual([]);
  });

  it.each([/^Done/, 'Back to the list'])(
    'shows every line, and keeps the filter for the way back by %s',
    async (name) => {
      const { router } = await openCheck('?group=any');
      expect(rows()).toHaveLength(2);

      fireEvent.click(screen.getByRole('link', { name }));
      await settle();

      expect(router.state.location.pathname).toBe(`/shopping/${menu.id}`);
      expect(router.state.location.search).toBe('?group=any');
    },
  );

  it('says that a missing menu does not exist', async () => {
    const { router } = await openShoppingList();
    globalThis.fetch = async () => apiError(404, 'NOT_FOUND');

    await act(() => router.navigate('/shopping/unknown/at-home'));

    expect((await screen.findByRole('alert')).textContent).toBe('This menu does not exist.');
    expect(screen.getByRole('link', { name: 'Go to the current list' })).toBeTruthy();
    expect(document.title).toBe('Menu not found | Grocery Planner');
  });
});
