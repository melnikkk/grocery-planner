import type { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OneOffLine } from '@grocery-planner/shared';
import { queryKeys } from '@/shared/api/query-keys';
import { apiError } from '@/test-support/api-responses';
import {
  controlStatusTimeout,
  holdWrites,
  listPath,
  listServer,
  market,
  save,
  saveStatus,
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

const milk = productLine(1, 'Milk', { ml: 750 });
const flour = productLine(2, 'Flour', { g: 1200 }, { pack: { amount: 1, unit: 'kg' } });

beforeEach(() => {
  serveList([flour, milk]);
});

const click = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const fill = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const valueOf = (label: string): string => screen.getByLabelText<HTMLInputElement>(label).value;

const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

const open = async (button: string): Promise<void> => {
  click(button);
  const dialog = within(screen.getByRole('dialog'));
  await waitFor(() => expect(dialog.queryByText(/^Loading/)).toBeNull());
};

const atHome = (name: string): void => {
  click(`More actions for ${name}`);
  click('Already at home');
};

const titles = () => shownGroups().map(([title]) => title);

const linesIn = (title: string): Array<string> => {
  const region = screen.queryByRole('region', { name: title });
  return region === null
    ? []
    : within(region)
        .getAllByRole('listitem', { hidden: true })
        .map((item) => item.querySelector('span span')?.textContent ?? '');
};

const statusChanges = (client: QueryClient) =>
  client.getMutationCache().findAll({ mutationKey: ['line-changes', menu.id] });

const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Add to the list' });

const type = (value: string): void => {
  fireEvent.change(field(), { target: { value } });
};

// What Enter in the field does.
const enter = () => act(async () => void fireEvent.submit(field()));

const choices = () =>
  within(screen.getByRole('group', { name: 'Buy at' })).getAllByRole<HTMLInputElement>('radio');

const chosenChoice = () => choices().find(({ checked }) => checked)?.labels?.[0]?.textContent;

const choose = (name: string): void => {
  fireEvent.click(screen.getByRole('radio', { name }));
};

describe('adding to the list', () => {
  it('sends the name alone on Enter, announces it and is ready for the next one', async () => {
    listServer.answerWrite = () => save(oneOffLine(3, 'Napkins'));
    await openShoppingList();
    expect(screen.queryByRole('group', { name: 'Buy at' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
    field().focus();

    type(' Napkins ');
    await enter();
    await settle();

    expect(listServer.writes).toEqual([
      {
        request: `POST ${listPath}/items`,
        body: { name: 'Napkins', quantity: null, group: { kind: 'any' } },
      },
    ]);
    expect(shownGroups()).toContainEqual(['Any store', [['Napkins', 'Extra']]]);
    expect(screen.getByRole('status').textContent).toBe('Napkins was added to Any store');
    expect(field().value).toBe('');
    expect(document.activeElement).toBe(field());
  });

  it('adds with the button, to the chosen store, and keeps the choice', async () => {
    listServer.answerWrite = () => save(oneOffLine(3, 'Rice', { group: storeExtra }));
    await openShoppingList();
    type('Rice');
    expect(choices().map(({ labels }) => labels?.[0]?.textContent)).toEqual([
      'Any store',
      'Store A',
      'Store B',
      'Buy fresh',
    ]);

    choose('Store A');
    click('Add');
    await settle();

    expect(listServer.writes[0]?.body).toEqual({
      name: 'Rice',
      quantity: null,
      group: { kind: 'store', storeId: market.id },
    });
    expect(screen.getByRole('status').textContent).toBe('Rice was added to Store A');
    expect(document.activeElement).toBe(field());
    type('Salt');
    expect(chosenChoice()).toBe('Store A');
  });

  it.each([
    ['', 'Any store'],
    [`?group=${market.id}`, 'Store A'],
    ['?group=fresh', 'Buy fresh'],
    ['?group=any', 'Any store'],
    ['?group=unknown', 'Any store'],
  ])('presets the group of the filter %j', async (search, preset) => {
    const { router } = await openShoppingList();
    await act(() => router.navigate(`/shopping/${menu.id}${search}`));

    type('Rice');

    expect(chosenChoice()).toBe(preset);
  });

  it('resets the choice when the filter changes', async () => {
    const { router } = await openShoppingList();
    const show = (search: string) => act(() => router.navigate(`/shopping/${menu.id}${search}`));
    type('Rice');
    choose('Buy fresh');

    await show(`?group=${market.id}`);
    expect(chosenChoice()).toBe('Store A');
    await show('');

    expect(chosenChoice()).toBe('Any store');
    expect(field().value).toBe('Rice');
  });

  it('does nothing with only spaces', async () => {
    await openShoppingList();

    type('   ');
    await enter();

    expect(screen.queryByRole('alert')).toBeNull();
    expect(listServer.writes).toEqual([]);
  });

  it('says why a name is refused', async () => {
    await openShoppingList();

    type('a'.repeat(101));
    await enter();

    expect(screen.getByRole('alert').textContent).toBe('This name is too long');
    expect(listServer.writes).toEqual([]);
  });

  it('keeps the name and the choice, and says so, when saving fails', async () => {
    await openShoppingList();
    type('Napkins');
    choose('Buy fresh');

    await enter();
    await settle();

    expect(screen.getByRole('alert').textContent).toContain('Not saved');
    expect(field().value).toBe('Napkins');
    expect(chosenChoice()).toBe('Buy fresh');
  });

  it('cannot be sent twice, and stays focusable while saving', async () => {
    const held = holdWrites();
    await openShoppingList();
    type('Napkins');

    await enter();
    await enter();

    expect(held).toHaveLength(1);
    expect([field().readOnly, field().disabled]).toEqual([true, false]);
    await act(async () => held[0]?.answer(save(oneOffLine(3, 'Napkins'))));
    await settle();
    expect([field().readOnly, field().value]).toEqual([false, '']);
  });

  it.each([
    ['loading', () => new Promise<Response>(() => {})],
    ['not available', async () => apiError(500, 'INTERNAL_ERROR')],
  ])('still adds to buy fresh while the stores are %s', async (_case, answer) => {
    const serve = globalThis.fetch;
    vi.stubGlobal('fetch', (path: string, init: RequestInit) =>
      path === '/api/stores' ? answer() : serve(path, init),
    );
    listServer.answerWrite = () => save(oneOffLine(3, 'Basil', { group: { kind: 'fresh' } }));
    await openShoppingList();
    type('Basil');
    expect(choices()).toHaveLength(2);

    choose('Buy fresh');
    await enter();
    await settle();

    expect(listServer.writes[0]?.body).toMatchObject({ group: { kind: 'fresh' } });
    expect(screen.getByRole('status').textContent).toBe('Basil was added to Buy fresh');
  });

  it('is there for an empty list of an ended menu', async () => {
    listServer.lines = [];
    listServer.menu = { ...menu, ended: true };

    await openShoppingList();

    expect(screen.getByText(/fills from the menu’s dishes/)).toBeTruthy();
    expect(field()).toBeTruthy();
  });

  it('keeps a line apart from a menu line of the same name', async () => {
    listServer.lines = [milk, oneOffLine(3, 'Milk', { group: storeExtra })];

    await openShoppingList();

    expect(linesIn('Store A')).toEqual(['Milk', 'Milk']);
    expect(screen.getByRole('button', { name: 'More actions for Milk' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'More actions for Milk (extra)' })).toBeTruthy();
  });
});

const storeExtra: OneOffLine['group'] = {
  kind: 'store',
  store: { id: market.id, name: market.name },
};

describe('an extra', () => {
  const rice = oneOffLine(3, 'Rice', { quantity: { amount: 2, unit: 'pcs' }, group: storeExtra });

  beforeEach(() => {
    listServer.lines = [rice];
  });

  it('can be edited', async () => {
    listServer.answerWrite = () => save({ ...rice, name: 'Brown rice', group: { kind: 'any' } });
    await openShoppingList();

    await open('More actions for Rice (extra)');
    click('Edit');
    expect([valueOf('Name'), valueOf('Amount'), valueOf('Unit'), valueOf('Store')]).toEqual([
      'Rice',
      '2',
      'pcs',
      market.id,
    ]);
    fill('Name', 'Brown rice');
    fill('Store', 'any');
    click('Save');
    await closed();

    expect(listServer.writes).toEqual([
      {
        request: `PUT /api/list-items/${rice.id}`,
        body: { name: 'Brown rice', quantity: rice.quantity, group: { kind: 'any' } },
      },
    ]);
    expect(titles()).toEqual(['Any store']);
  });

  it('can be given an amount and put in buy fresh', async () => {
    listServer.answerWrite = () => save({ ...rice, group: { kind: 'fresh' } });
    await openShoppingList();

    await open('More actions for Rice (extra)');
    click('Edit');
    fill('Amount', '1,5');
    fill('Unit', 'kg');
    fill('Store', 'fresh');
    click('Save');
    await closed();

    expect(listServer.writes[0]?.body).toEqual({
      name: 'Rice',
      quantity: { amount: 1.5, unit: 'kg' },
      group: { kind: 'fresh' },
    });
  });

  it('requires a name', async () => {
    await openShoppingList();

    await open('More actions for Rice (extra)');
    click('Edit');
    fill('Name', '');
    click('Save');

    expect((await screen.findByRole('alert')).textContent).toBe('Enter a name');
    expect(listServer.writes).toEqual([]);
  });

  it('is deleted without a confirmation', async () => {
    listServer.answerWrite = () => {
      listServer.lines = [];
      return new Response(null, { status: 204 });
    };
    await openShoppingList();

    await open('More actions for Rice (extra)');
    click('Delete');
    await closed();

    expect(listServer.writes.map(({ request }) => request)).toEqual([
      `DELETE /api/list-items/${rice.id}`,
    ]);
    expect(screen.getByText(/list is empty/)).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Rice was deleted');
  });

  it('stays, and says so, when it cannot be deleted', async () => {
    await openShoppingList();

    await open('More actions for Rice (extra)');
    click('Delete');

    expect((await screen.findByRole('alert')).textContent).toContain('Check your connection');
    expect(linesIn('Store A')).toEqual(['Rice']);
  });

  it('says that it was already deleted by someone else', async () => {
    listServer.answerWrite = () => {
      listServer.lines = [];
      return apiError(404, 'NOT_FOUND');
    };
    await openShoppingList();

    await open('More actions for Rice (extra)');
    click('Delete');

    expect((await screen.findByRole('alert')).textContent).toBe('This extra was already deleted.');
  });
});

const openAmount = async (name: string): Promise<void> => {
  await open(`More actions for ${name}`);
  click('Change amount');
};

describe('changing the amount of a menu line', () => {
  it.each([
    ['the calculated need in a sensible unit', flour, '1.2', 'kg'],
    [
      'the manual amount',
      { ...flour, customQuantity: { amount: 1500, unit: 'g' as const } },
      '1500',
      'g',
    ],
    ['nothing for to taste', productLine(2, 'Flour', {}), '', 'g'],
    ['nothing for two dimensions', productLine(2, 'Flour', { g: 200, pcs: 2 }), '', 'g'],
  ])('starts from %s', async (_case, line, amount, unit) => {
    listServer.lines = [line];
    await openShoppingList();

    await openAmount('Flour');

    expect([valueOf('Amount'), valueOf('Unit')]).toEqual([amount, unit]);
  });

  it('shows that it was edited, with the need and new packs', async () => {
    const customQuantity = { amount: 2500, unit: 'g' } as const;
    listServer.answerWrite = () => save({ ...flour, customQuantity });
    await openShoppingList();

    await openAmount('Flour');
    expect(screen.queryByRole('button', { name: 'Use calculated amount' })).toBeNull();
    fill('Amount', '2500');
    fill('Unit', 'g');
    click('Save');
    await closed();

    expect(listServer.writes).toEqual([
      { request: `PATCH /api/list-items/${flour.id}`, body: { quantity: customQuantity } },
    ]);
    expect(shownGroups()[0]?.[1]).toContainEqual([
      'Flour',
      '2.5 kg (3 × 1 kg)',
      'Edited · the menu needs 1.2 kg',
    ]);
  });

  it('says only that a to taste line was edited', async () => {
    listServer.lines = [productLine(2, 'Salt', {}, { customQuantity: { amount: 1, unit: 'pcs' } })];

    await openShoppingList();

    expect(shownGroups()).toEqual([['Store A', [['Salt', '1 pcs', 'Edited']]]]);
  });

  it('restores the calculated amount', async () => {
    listServer.lines = [{ ...flour, customQuantity: { amount: 3, unit: 'kg' } }];
    listServer.answerWrite = () => save(flour);
    await openShoppingList();

    await openAmount('Flour');
    click('Use calculated amount');
    await closed();

    expect(listServer.writes[0]?.body).toEqual({ quantity: null });
    expect(shownGroups()).toEqual([['Store A', [['Flour', '1.2 kg (2 × 1 kg)']]]]);
  });

  it('asks for an amount and keeps the input when saving fails', async () => {
    await openShoppingList();
    await openAmount('Flour');
    fill('Amount', '');
    click('Save');
    expect((await screen.findByRole('alert')).textContent).toBe('Enter an amount');

    fill('Amount', '2');
    click('Save');

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Not saved'));
    expect(valueOf('Amount')).toBe('2');
  });
});

describe('already at home', () => {
  it('moves a line to its own section below all groups, and puts it back', async () => {
    listServer.lines = [milk, productLine(2, 'Tomatoes', { g: 400 }, { group: { kind: 'fresh' } })];
    listServer.answerWrite = saveStatus;
    await openShoppingList();

    atHome('Milk');

    await waitFor(() => expect(titles()).toEqual(['Buy fresh', 'Already at home']));
    expect(linesIn('Already at home')).toEqual(['Milk']);
    unfoldAtHome();
    expect(screen.getByRole('button', { name: 'More actions for Milk' })).toBeTruthy();
    expect(listServer.writes).toEqual([
      { request: `PATCH /api/list-items/${milk.id}`, body: { status: 'at_home' } },
    ]);

    const putBack = screen.getByRole('button', { name: 'Put back Milk' });
    putBack.focus();
    fireEvent.click(putBack);
    await settle();

    expect(titles()).toEqual([storeA.kind === 'store' ? storeA.store.name : '', 'Buy fresh']);
    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'Add to the list' }).closest('[tabindex]'),
    );
    expect(listServer.writes[1]?.body).toEqual({ status: 'open' });
  });

  it('shows fast changes of two lines at once and never lets a line flicker back', async () => {
    const held = holdWrites();
    const { client } = await openShoppingList();

    atHome('Milk');
    await settle();
    atHome('Flour');
    await settle();
    expect(linesIn('Already at home').toSorted()).toEqual(['Flour', 'Milk']);

    await act(() => client.invalidateQueries({ queryKey: queryKeys.list(menu.id) }));
    await settle();
    expect(linesIn('Already at home').toSorted()).toEqual(['Flour', 'Milk']);

    const answer = async (index: number): Promise<void> => {
      await act(async () => {
        const change = held[index];
        change?.answer(saveStatus(change.write));
      });
      expect(linesIn('Already at home').toSorted()).toEqual(['Flour', 'Milk']);
    };
    await answer(1);
    await answer(0);
    await settle();
    expect(linesIn('Already at home').toSorted()).toEqual(['Flour', 'Milk']);
    expect(screen.queryByText(/was not saved/)).toBeNull();
  });

  it('does not show the previous status again while the saved one arrives', async () => {
    listServer.answerWrite = saveStatus;
    await openShoppingList();
    const shown: Array<boolean> = [];
    const observer = new MutationObserver(() => {
      shown.push(linesIn('Already at home').includes('Milk'));
    });
    observer.observe(document.body, { childList: true, subtree: true });

    atHome('Milk');
    await waitFor(() => expect(shown).toContain(true));
    await settle();
    await settle();
    await settle();
    observer.disconnect();

    expect(shown.slice(shown.indexOf(true))).not.toContain(false);
  });

  it('shows the saved line with a retry after a failure, also when reopened', async () => {
    const { router } = await openShoppingList();

    atHome('Milk');

    expect(await screen.findByText('Milk was not saved')).toBeTruthy();
    expect(linesIn('Store A')).toEqual(['Flour', 'Milk']);
    await act(() => router.navigate(`/menus/${menu.id}`));
    await act(() => router.navigate(`/shopping/${menu.id}`));
    expect(await screen.findByText('Milk was not saved')).toBeTruthy();

    listServer.answerWrite = saveStatus;
    click('Try again to save Milk');
    await settle();

    expect(linesIn('Already at home')).toEqual(['Milk']);
    expect(screen.queryByText(/was not saved/)).toBeNull();
    expect(listServer.writes.map(({ body }) => body)).toEqual([
      { status: 'at_home' },
      { status: 'at_home' },
    ]);
  });

  it('counts a pending change on the page of the menu', async () => {
    holdWrites();
    const { router } = await openShoppingList();
    atHome('Milk');
    await settle();

    await act(() => router.navigate(`/menus/${menu.id}`));
    await settle();

    expect(screen.getByRole('link', { name: /^Shopping list/ }).textContent).toBe(
      'Shopping list: 1 to buy',
    );
  });

  it('keeps a pending change when the view is left and opened again', async () => {
    holdWrites();
    const { router } = await openShoppingList();
    atHome('Milk');
    await settle();

    await act(() => router.navigate(`/menus/${menu.id}`));
    await act(() => router.navigate(`/shopping/${menu.id}`));
    await settle();

    expect(linesIn('Already at home')).toEqual(['Milk']);
  });

  it('gives up after 5 seconds', async () => {
    const timeout = controlStatusTimeout();
    await openShoppingList();
    atHome('Milk');
    await settle();
    expect(linesIn('Already at home')).toEqual(['Milk']);

    await timeout.expire();

    expect(await screen.findByText('Milk was not saved')).toBeTruthy();
    expect(linesIn('Store A')).toEqual(['Flour', 'Milk']);
    timeout.restore();
  });

  it('does not report a failed change that the server turns out to have', async () => {
    listServer.answerWrite = (write) => {
      saveStatus(write);
      return apiError(500, 'INTERNAL_ERROR');
    };
    await openShoppingList();

    atHome('Milk');
    await settle();

    expect(linesIn('Already at home')).toEqual(['Milk']);
    expect(screen.queryByText(/was not saved/)).toBeNull();
  });

  it('keeps no change that the saved list already shows', async () => {
    listServer.answerWrite = saveStatus;
    const { client } = await openShoppingList();

    atHome('Milk');
    await waitFor(() => expect(linesIn('Already at home')).toEqual(['Milk']));
    unfoldAtHome();
    click('Put back Milk');
    await waitFor(() => expect(linesIn('Store A')).toContain('Milk'));
    atHome('Milk');
    await waitFor(() => expect(linesIn('Already at home')).toEqual(['Milk']));
    atHome('Flour');
    await waitFor(() => expect(linesIn('Already at home')).toHaveLength(2));

    expect(statusChanges(client)).toEqual([]);
  });

  it('replaces the message with a later change of the line', async () => {
    const { client } = await openShoppingList();
    atHome('Milk');
    expect(await screen.findByText('Milk was not saved')).toBeTruthy();
    holdWrites();

    atHome('Milk');
    await settle();

    expect(screen.queryByText(/was not saved/)).toBeNull();
    expect(linesIn('Already at home')).toEqual(['Milk']);
    expect(statusChanges(client)).toHaveLength(1);
  });

  it('asks for no retry when the line is gone', async () => {
    listServer.answerWrite = () => {
      listServer.lines = [flour];
      return apiError(404, 'NOT_FOUND');
    };
    await openShoppingList();

    atHome('Milk');
    await settle();

    expect(screen.queryByText('Milk')).toBeNull();
    expect(screen.queryByRole('button', { name: /Try again/ })).toBeNull();
  });
});
