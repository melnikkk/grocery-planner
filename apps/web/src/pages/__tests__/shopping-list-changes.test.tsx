import type { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExtraLine, ListLine, ListedStore, MenuLine } from '@grocery-planner/shared';
import { queryKeys } from '@/shared/api/query-keys';
import { apiError, json } from '@/test-support/api-responses';
import {
  extraLine,
  menu,
  menuLine,
  openShoppingList,
  shownGroups,
  storeA,
} from '@/test-support/shopping-list';

const market: ListedStore = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Store A',
  productCount: 0,
};

const listPath = `/api/menus/${menu.id}/list`;
const milk = menuLine(1, 'Milk', { ml: 750 });
const flour = menuLine(2, 'Flour', { g: 1200 }, { pack: { amount: 1, unit: 'kg' } });

interface Write {
  request: string;
  body: unknown;
}

let lines: Array<ListLine> = [];
let writes: Array<Write> = [];
let answerWrite: (write: Write, signal: AbortSignal) => Response | Promise<Response>;

const save = (line: ListLine): Response => {
  lines = lines.some(({ id }) => id === line.id)
    ? lines.map((other) => (other.id === line.id ? line : other))
    : [...lines, line];
  return json(200, line);
};

const lineOf = ({ request }: Write): MenuLine => {
  const found = lines.find(({ id }) => request.endsWith(id));
  if (found?.kind !== 'menu') {
    throw new Error(`No menu line for ${request}`);
  }
  return found;
};

beforeEach(() => {
  lines = [flour, milk];
  writes = [];
  answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method !== 'GET') {
      const write = {
        request: `${init.method} ${path}`,
        body: init.body ? JSON.parse(await new Response(init.body).text()) : undefined,
      };
      writes.push(write);
      return answerWrite(write, init.signal ?? new AbortController().signal);
    }
    if (path === '/api/stores') {
      return json(200, [market]);
    }
    if (path === listPath) {
      return json(200, lines);
    }
    return path === `/api/menus/${menu.id}` ? json(200, menu) : json(200, []);
  });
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

// React Query tells the components in a later task.
const settle = (): Promise<void> => act(() => new Promise<void>((resolve) => setTimeout(resolve)));

const titles = () => shownGroups().map(([title]) => title);

const linesIn = (title: string): Array<string> => {
  const region = screen.queryByRole('region', { name: title });
  return region === null
    ? []
    : within(region)
        .getAllByRole('listitem')
        .map((item) => item.querySelector('span')?.textContent ?? '');
};

const holdWrites = () => {
  const held: Array<{ write: Write; answer: (response: Response) => void }> = [];
  answerWrite = (write) =>
    new Promise<Response>((answer) => {
      held.push({ write, answer });
    });
  return held;
};

const statusChanges = (client: QueryClient) =>
  client.getMutationCache().findAll({ mutationKey: ['line-status', menu.id] });

const saveStatus = (write: Write): Response => {
  const line = lineOf(write);
  const { status }: { status: MenuLine['status'] } = Object(write.body);
  return save({ ...line, status });
};

describe('adding an extra', () => {
  it('sends the name alone, shows it as an extra in any store and announces it', async () => {
    answerWrite = () => save(extraLine(3, 'Napkins'));
    await openShoppingList();

    await open('Add extra');
    fill('Name', ' Napkins ');
    click('Save');
    await closed();

    expect(writes).toEqual([
      {
        request: `POST ${listPath}/items`,
        body: { name: 'Napkins', quantity: null, storeId: null },
      },
    ]);
    expect(shownGroups()).toContainEqual(['Any store', [['Napkins', 'Extra']]]);
    expect(screen.getByRole('status').textContent).toBe('Napkins was added');
  });

  it('sends the amount and the chosen store', async () => {
    answerWrite = () =>
      save(extraLine(3, 'Rice', { quantity: { amount: 1.5, unit: 'kg' }, group: storeExtra }));
    await openShoppingList();

    await open('Add extra');
    fill('Name', 'Rice');
    fill('Amount', '1,5');
    fill('Unit', 'kg');
    fill('Store', market.id);
    click('Save');
    await closed();

    expect(writes[0]?.body).toEqual({
      name: 'Rice',
      quantity: { amount: 1.5, unit: 'kg' },
      storeId: market.id,
    });
    expect(screen.getByText('1.5 kg')).toBeTruthy();
  });

  it('is offered by an empty list, and requires a name', async () => {
    lines = [];
    await openShoppingList();
    expect(screen.getByText(/fills from the menu’s dishes/)).toBeTruthy();

    await open('Add extra');
    click('Save');

    expect((await screen.findByRole('alert')).textContent).toBe('Enter a name');
    expect(writes).toEqual([]);
  });

  it('keeps what was typed and says so when saving fails', async () => {
    await openShoppingList();
    await open('Add extra');
    fill('Name', 'Napkins');

    click('Save');

    expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
    expect(valueOf('Name')).toBe('Napkins');
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('keeps a line apart from a menu line of the same name', async () => {
    lines = [milk, extraLine(3, 'Milk', { group: storeExtra })];

    await openShoppingList();

    expect(linesIn('Store A')).toEqual(['Milk', 'Milk']);
    expect(screen.getByRole('button', { name: 'More actions for Milk' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'More actions for Milk (extra)' })).toBeTruthy();
  });
});

const storeExtra: ExtraLine['group'] = {
  kind: 'store',
  store: { id: market.id, name: market.name },
};

describe('an extra', () => {
  const rice = extraLine(3, 'Rice', { quantity: { amount: 2, unit: 'pcs' }, group: storeExtra });

  beforeEach(() => {
    lines = [rice];
  });

  it('can be edited', async () => {
    answerWrite = () => save({ ...rice, name: 'Brown rice', group: { kind: 'any' } });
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
    fill('Store', '');
    click('Save');
    await closed();

    expect(writes).toEqual([
      {
        request: `PUT /api/list-items/${rice.id}`,
        body: { name: 'Brown rice', quantity: rice.quantity, storeId: null },
      },
    ]);
    expect(titles()).toEqual(['Any store']);
  });

  it('is deleted without a confirmation', async () => {
    answerWrite = () => {
      lines = [];
      return new Response(null, { status: 204 });
    };
    await openShoppingList();

    await open('More actions for Rice (extra)');
    click('Delete');
    await closed();

    expect(writes.map(({ request }) => request)).toEqual([`DELETE /api/list-items/${rice.id}`]);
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
    answerWrite = () => {
      lines = [];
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
    ['nothing for to taste', menuLine(2, 'Flour', {}), '', 'g'],
    ['nothing for two dimensions', menuLine(2, 'Flour', { g: 200, pcs: 2 }), '', 'g'],
  ])('starts from %s', async (_case, line, amount, unit) => {
    lines = [line];
    await openShoppingList();

    await openAmount('Flour');

    expect([valueOf('Amount'), valueOf('Unit')]).toEqual([amount, unit]);
  });

  it('shows that it was edited, with the need and new packs', async () => {
    const customQuantity = { amount: 2500, unit: 'g' } as const;
    answerWrite = () => save({ ...flour, customQuantity });
    await openShoppingList();

    await openAmount('Flour');
    expect(screen.queryByRole('button', { name: 'Use calculated amount' })).toBeNull();
    fill('Amount', '2500');
    fill('Unit', 'g');
    click('Save');
    await closed();

    expect(writes).toEqual([
      { request: `PATCH /api/list-items/${flour.id}`, body: { quantity: customQuantity } },
    ]);
    expect(shownGroups()[0]?.[1]).toContainEqual([
      'Flour',
      '2.5 kg (3 × 1 kg)',
      'Edited · the menu needs 1.2 kg',
    ]);
  });

  it('says only that a to taste line was edited', async () => {
    lines = [menuLine(2, 'Salt', {}, { customQuantity: { amount: 1, unit: 'pcs' } })];

    await openShoppingList();

    expect(shownGroups()).toEqual([['Store A', [['Salt', '1 pcs', 'Edited']]]]);
  });

  it('restores the calculated amount', async () => {
    lines = [{ ...flour, customQuantity: { amount: 3, unit: 'kg' } }];
    answerWrite = () => save(flour);
    await openShoppingList();

    await openAmount('Flour');
    click('Use calculated amount');
    await closed();

    expect(writes[0]?.body).toEqual({ quantity: null });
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
    lines = [milk, menuLine(2, 'Tomatoes', { g: 400 }, { group: { kind: 'fresh' } })];
    answerWrite = saveStatus;
    await openShoppingList();

    atHome('Milk');

    await waitFor(() => expect(titles()).toEqual(['Buy fresh', 'Already at home']));
    expect(linesIn('Already at home')).toEqual(['Milk']);
    expect(screen.queryByRole('button', { name: 'More actions for Milk' })).toBeNull();
    expect(writes).toEqual([
      { request: `PATCH /api/list-items/${milk.id}`, body: { status: 'at_home' } },
    ]);

    const putBack = screen.getByRole('button', { name: 'Put back Milk' });
    putBack.focus();
    fireEvent.click(putBack);
    await settle();

    expect(titles()).toEqual([storeA.kind === 'store' ? storeA.store.name : '', 'Buy fresh']);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Add extra' }).closest('[tabindex]'),
    );
    expect(writes[1]?.body).toEqual({ status: 'open' });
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
    expect(screen.queryByText('Not saved')).toBeNull();
  });

  it('does not show the previous status again while the saved one arrives', async () => {
    answerWrite = saveStatus;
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

    expect(await screen.findByText('Not saved')).toBeTruthy();
    expect(linesIn('Store A')).toEqual(['Flour', 'Milk']);
    await act(() => router.navigate(`/menus/${menu.id}`));
    await act(() => router.navigate(`/menus/${menu.id}/list`));
    expect(await screen.findByText('Not saved')).toBeTruthy();

    answerWrite = saveStatus;
    click('Try again to save Milk');
    await settle();

    expect(linesIn('Already at home')).toEqual(['Milk']);
    expect(screen.queryByText('Not saved')).toBeNull();
    expect(writes.map(({ body }) => body)).toEqual([{ status: 'at_home' }, { status: 'at_home' }]);
  });

  it('keeps a pending change when the view is left and opened again', async () => {
    holdWrites();
    const { router } = await openShoppingList();
    atHome('Milk');
    await settle();

    await act(() => router.navigate(`/menus/${menu.id}`));
    await act(() => router.navigate(`/menus/${menu.id}/list`));
    await settle();

    expect(linesIn('Already at home')).toEqual(['Milk']);
  });

  it('gives up after 5 seconds', async () => {
    const timeout = new AbortController();
    const timeoutOf = AbortSignal.timeout.bind(AbortSignal);
    const requested = vi
      .spyOn(AbortSignal, 'timeout')
      .mockImplementation((ms) => (ms === 5_000 ? timeout.signal : timeoutOf(ms)));
    answerWrite = (_write, signal) =>
      new Promise<Response>((_answer, reject) => {
        signal.addEventListener('abort', () => reject(new Error('aborted')));
      });
    await openShoppingList();
    atHome('Milk');
    await settle();
    expect(linesIn('Already at home')).toEqual(['Milk']);

    await act(async () => {
      timeout.abort();
    });

    expect(await screen.findByText('Not saved')).toBeTruthy();
    expect(linesIn('Store A')).toEqual(['Flour', 'Milk']);
    requested.mockRestore();
  });

  it('does not report a failed change that the server turns out to have', async () => {
    answerWrite = (write) => {
      saveStatus(write);
      return apiError(500, 'INTERNAL_ERROR');
    };
    await openShoppingList();

    atHome('Milk');
    await settle();

    expect(linesIn('Already at home')).toEqual(['Milk']);
    expect(screen.queryByText('Not saved')).toBeNull();
  });

  it('keeps only the latest finished change of a line', async () => {
    answerWrite = saveStatus;
    const { client } = await openShoppingList();

    atHome('Milk');
    await waitFor(() => expect(linesIn('Already at home')).toEqual(['Milk']));
    click('Put back Milk');
    await waitFor(() => expect(linesIn('Store A')).toContain('Milk'));
    atHome('Milk');
    await waitFor(() => expect(linesIn('Already at home')).toEqual(['Milk']));
    atHome('Flour');
    await waitFor(() => expect(linesIn('Already at home')).toHaveLength(2));

    expect(statusChanges(client)).toHaveLength(2);
  });

  it('replaces the message with a later change of the line', async () => {
    const { client } = await openShoppingList();
    atHome('Milk');
    expect(await screen.findByText('Not saved')).toBeTruthy();
    holdWrites();

    atHome('Milk');
    await settle();

    expect(screen.queryByText('Not saved')).toBeNull();
    expect(linesIn('Already at home')).toEqual(['Milk']);
    expect(statusChanges(client)).toHaveLength(1);
  });

  it('asks for no retry when the line is gone', async () => {
    answerWrite = () => {
      lines = [flour];
      return apiError(404, 'NOT_FOUND');
    };
    await openShoppingList();

    atHome('Milk');
    await settle();

    expect(screen.queryByText('Milk')).toBeNull();
    expect(screen.queryByRole('button', { name: /Try again/ })).toBeNull();
  });
});
