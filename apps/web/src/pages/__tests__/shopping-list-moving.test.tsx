import type { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ListLine } from '@grocery-planner/shared';
import { queryKeys } from '@/shared/api/query-keys';
import { apiError } from '@/test-support/api-responses';
import {
  controlStatusTimeout,
  discounter,
  holdWrites,
  listServer,
  market,
  save,
  saveChange,
  serveList,
  settle,
} from '@/test-support/list-server';
import {
  oneOffLine,
  menu,
  productLine,
  openShoppingList,
  shownGroups,
  storeA,
  unfoldAtHome,
} from '@/test-support/shopping-list';

const eggs = productLine(1, 'Eggs', { pcs: 3 });
const milk = productLine(2, 'Milk', { ml: 750 });
const rice = productLine(3, 'Rice', { g: 500 }, { status: 'at_home' });
const soap = oneOffLine(4, 'Soap');

beforeEach(() => {
  serveList([eggs, milk, rice, soap]);
  listServer.answerWrite = saveChange;
});

const click = async (name: string): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name }));
  await settle();
};

const openMoveOptions = async (name: string): Promise<void> => {
  await click(`More actions for ${name}`);
  await click('Move to another store');
};

const move = async (name: string, target: string): Promise<void> => {
  await openMoveOptions(name);
  await click(target);
};

const options = () =>
  within(screen.getByRole('dialog'))
    .getAllByRole('button')
    .map((button) => button.textContent);

const namesByGroup = () => shownGroups().map(([title, lines]) => [title, lines?.length]);

const progressOf = (group: string) =>
  within(screen.getByRole('region', { name: group })).getByText(/ taken$/).textContent;

const detailsOf = (name: string): string => screen.getByText(name).closest('li')?.textContent ?? '';

const box = (name: string): HTMLInputElement =>
  screen.getByRole('checkbox', { name: new RegExp(`^${name}`) });

const bodies = () => listServer.writes.map(({ body }) => body);

const toStoreB = { group: { kind: 'store', storeId: discounter.id } };

describe('the move options', () => {
  it('offer every group but the current one, and mark the usual one', async () => {
    await openShoppingList();

    await openMoveOptions('Eggs');
    expect(options()).toEqual(['Store B', 'Buy fresh', 'Any store', 'Cancel']);
    await click('Store B');
    await openMoveOptions('Eggs');

    expect(options()).toEqual(['Store A (usual)', 'Buy fresh', 'Any store', 'Cancel']);
  });

  it('are offered for extras and for lines at home, but not for taken lines', async () => {
    serveList([rice, soap, oneOffLine(5, 'Towels', { status: 'taken' })]);
    await openShoppingList();
    unfoldAtHome();

    await openMoveOptions('Rice');
    expect(options()).toEqual(['Store B', 'Buy fresh', 'Any store', 'Cancel']);
    await click('Cancel');
    await openMoveOptions('Soap (extra)');
    expect(options()).toEqual(['Store A', 'Store B', 'Buy fresh', 'Cancel']);
    await click('Cancel');
    await click('More actions for Towels (extra)');

    expect(screen.queryByRole('button', { name: 'Move to another store' })).toBeNull();
  });

  it('offer only the move for a line at home', async () => {
    await openShoppingList();
    unfoldAtHome();

    await click('More actions for Rice');

    expect(options()).toEqual(['Move to another store', 'Cancel']);
  });
});

describe('moving a line', () => {
  it('shows it at once in the new group, marked as moved, with both progresses', async () => {
    const held = holdWrites();
    await openShoppingList();
    fireEvent.click(box('Milk'));
    await settle();
    expect(progressOf('Store A')).toBe('1 of 2 taken');

    await move('Eggs', 'Store B');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(progressOf('Store A')).toBe('1 of 1 taken');
    expect(progressOf('Store B')).toBe('0 of 1 taken');
    expect(detailsOf('Eggs')).toContain('Moved from Store A');
    expect(screen.getByRole('status').textContent).toBe('Eggs moved to Store B');
    expect(held.map(({ write }) => write.body)).toEqual([{ status: 'taken' }, toStoreB]);
  });

  it('returns it with the usual group, without the mark', async () => {
    await openShoppingList();

    await move('Eggs', 'Buy fresh');
    await move('Eggs', 'Store A (usual)');

    expect(detailsOf('Eggs')).not.toContain('Moved from');
    expect(namesByGroup()).toEqual([
      ['Store A', 2],
      ['Any store', 1],
      ['Already at home', 1],
    ]);
    expect(bodies()).toEqual([
      { group: { kind: 'fresh' } },
      { group: { kind: 'store', storeId: market.id } },
    ]);
  });

  it('keeps an extra and a line at home movable, and marks them', async () => {
    await openShoppingList();
    unfoldAtHome();

    await move('Soap (extra)', 'Buy fresh');
    await move('Rice', 'Any store');

    expect(detailsOf('Soap')).toContain('Moved from Any store');
    expect(detailsOf('Rice')).toContain('Moved from Store A');
  });

  it('returns it after a failure, keeps a tick made meanwhile, and can retry', async () => {
    const held = holdWrites();
    await openShoppingList();
    await move('Eggs', 'Store B');
    fireEvent.click(box('Eggs'));
    await settle();
    expect(box('Eggs').checked).toBe(true);

    await act(async () => held[0]?.answer(new Response(null, { status: 500 })));
    await settle();

    expect(box('Eggs').checked).toBe(true);
    expect(detailsOf('Eggs')).not.toContain('Moved from');
    expect((await screen.findByRole('alert')).textContent).toBe('Eggs was not saved');
    await act(async () => held[1]?.answer(saveChange(held[1].write)));
    await settle();
    expect(box('Eggs').checked).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();

    listServer.answerWrite = saveChange;
    fireEvent.click(box('Eggs'));
    await settle();
    expect(screen.getByRole('alert').textContent).toBe('Eggs was not saved');
    await click('Try again to save Eggs');

    expect(detailsOf('Eggs')).toContain('Moved from Store A');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says that the store was deleted, offers no retry and can be dismissed', async () => {
    listServer.answerWrite = () => apiError(409, 'STORE_NOT_FOUND');
    await openShoppingList();

    await move('Eggs', 'Store B');

    expect(screen.getByRole('alert').textContent).toBe(
      'Eggs was not moved, because the store was deleted',
    );
    expect(screen.queryByRole('button', { name: /Try again/ })).toBeNull();
    await click('Dismiss the message about Eggs');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('does not come back as not saved after a request that failed but was saved', async () => {
    listServer.answerWrite = (write) => {
      saveChange(write);
      return new Response(null, { status: 500 });
    };
    const { client } = await openShoppingList();
    await move('Eggs', 'Store B');
    expect(detailsOf('Eggs')).toContain('Moved from Store A');
    expect(screen.queryByRole('alert')).toBeNull();

    listServer.lines = [eggs, milk, rice, soap];
    await act(() => client.invalidateQueries({ queryKey: queryKeys.list(menu.id) }));
    await settle();

    expect(detailsOf('Eggs')).not.toContain('Moved from');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('forgets an earlier move that failed once a later one is saved', async () => {
    const held = holdWrites();
    const { client } = await openShoppingList();
    await move('Eggs', 'Store B');
    await move('Eggs', 'Buy fresh');

    await act(async () => held[0]?.answer(new Response(null, { status: 500 })));
    await settle();
    await act(async () => held[1]?.answer(saveChange(held[1].write)));
    await settle();
    listServer.lines = [eggs, milk, rice, soap];
    await act(() => client.invalidateQueries({ queryKey: queryKeys.list(menu.id) }));
    await settle();

    expect(detailsOf('Eggs')).not.toContain('Moved from');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('is not undone by a tick that fails, and a retry sends only the tick', async () => {
    const held = holdWrites();
    await openShoppingList();
    await move('Eggs', 'Store B');
    fireEvent.click(box('Eggs'));
    await settle();

    await act(async () => held[0]?.answer(saveChange(held[0].write)));
    await settle();
    await act(async () => held[1]?.answer(new Response(null, { status: 500 })));
    await settle();

    expect(box('Eggs').checked).toBe(false);
    expect(detailsOf('Eggs')).toContain('Moved from Store A');
    listServer.answerWrite = saveChange;
    await click('Try again to save Eggs');
    expect(box('Eggs').checked).toBe(true);
    expect(bodies().slice(2)).toEqual([{ status: 'taken' }]);
  });

  it('retries a failed move before a failed tick of the same line', async () => {
    listServer.answerWrite = () => new Response(null, { status: 500 });
    await openShoppingList();
    fireEvent.click(box('Eggs'));
    await settle();
    await move('Eggs', 'Store B');
    listServer.writes = [];
    listServer.answerWrite = saveChange;

    await click('Try again to save Eggs');
    await settle();

    expect(bodies()).toEqual([toStoreB, { status: 'taken' }]);
    expect(box('Eggs').checked).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('gives up after 5 seconds', async () => {
    const timeout = controlStatusTimeout();
    await openShoppingList();
    await move('Eggs', 'Store B');
    expect(detailsOf('Eggs')).toContain('Moved from');

    await timeout.expire();

    expect((await screen.findByRole('alert')).textContent).toBe('Eggs was not saved');
    expect(detailsOf('Eggs')).not.toContain('Moved from');
    timeout.restore();
  });

  it('shows a move made by someone else', async () => {
    const { client } = await openShoppingList();

    listServer.lines = [{ ...eggs, group: { kind: 'fresh' }, movedFrom: storeA }];
    await act(() => client.invalidateQueries({ queryKey: queryKeys.list(menu.id) }));
    await settle();

    expect(namesByGroup()).toEqual([['Buy fresh', 1]]);
    expect(detailsOf('Eggs')).toContain('Moved from Store A');
  });
});

const chips = () =>
  within(screen.getByRole('navigation', { name: 'Show' }))
    .getAllByRole('link')
    .map((chip) => chip.querySelector('[aria-hidden]:not(svg)')?.textContent);

describe('moving a line with a filter on', () => {
  it('takes it out of view, keeps the focus and updates the chips', async () => {
    const { router } = await openShoppingList();
    await act(() => router.navigate(`/shopping/${menu.id}?group=any`));

    await move('Soap (extra)', 'Store B');

    expect(screen.getByText('This group has no lines.')).toBeTruthy();
    expect(chips()).toEqual(['All 3', 'Store A 2', 'Store B 1']);
    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'Add to the list' }).closest('[tabindex]'),
    );
    expect(screen.getByRole('status').textContent).toBe('Soap moved to Store B');
  });
});

const update = async (client: QueryClient, line: ListLine): Promise<void> => {
  save(line);
  await act(() => client.invalidateQueries({ queryKey: queryKeys.list(menu.id) }));
  await settle();
};

const fill = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const valueOf = (label: string): string => screen.getByLabelText<HTMLInputElement>(label).value;

describe('the sheet of a line during live updates', () => {
  it('follows a move by someone else, so that the line can be returned', async () => {
    const { client } = await openShoppingList();
    await openMoveOptions('Eggs');

    await update(client, { ...eggs, group: { kind: 'fresh' }, movedFrom: storeA });

    expect(options()).toEqual(['Store A (usual)', 'Store B', 'Any store', 'Cancel']);
  });

  it('withdraws the move when someone else takes the line', async () => {
    const { client } = await openShoppingList();
    await openMoveOptions('Eggs');

    await update(client, { ...eggs, status: 'taken' });

    expect(options()).toEqual(['Cancel']);
    expect(listServer.writes).toEqual([]);
  });

  it('keeps a typed amount when the line changes', async () => {
    const { client } = await openShoppingList();
    await click('More actions for Eggs');
    await click('Change amount');
    fill('Amount', '12');

    await update(client, { ...eggs, status: 'taken', customQuantity: { amount: 4, unit: 'pcs' } });

    expect(valueOf('Amount')).toBe('12');
  });

  it('keeps a typed name when the extra changes', async () => {
    const { client } = await openShoppingList();
    await click('More actions for Soap (extra)');
    await click('Edit');
    fill('Name', 'Liquid soap');

    await update(client, { ...soap, name: 'Bar soap', status: 'taken' });

    expect(valueOf('Name')).toBe('Liquid soap');
  });
});

const cancel = async (): Promise<void> => {
  expect(screen.getByText('Loading the stores…')).toBeTruthy();
  await click('Cancel');
  expect(screen.queryByRole('dialog')).toBeNull();
};

describe('a sheet whose stores are not loaded', () => {
  beforeEach(() => {
    const serve = globalThis.fetch;
    vi.stubGlobal('fetch', (path: string, init: RequestInit) =>
      path === '/api/stores' ? new Promise<Response>(() => {}) : serve(path, init),
    );
  });

  it('can be cancelled from the move options and the extra form', async () => {
    await openShoppingList();

    await openMoveOptions('Eggs');
    await cancel();
    await click('More actions for Soap (extra)');
    await click('Edit');
    await cancel();
  });
});
