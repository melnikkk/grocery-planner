import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { queryKeys } from '@/shared/api/query-keys';
import {
  controlStatusTimeout,
  holdWrites,
  listServer,
  market,
  saveStatus,
  serveList,
  settle,
} from '@/test-support/list-server';
import {
  oneOffLine,
  menu,
  productLine,
  openShoppingList,
  titleOf,
} from '@/test-support/shopping-list';

const eggs = productLine(1, 'Eggs', { pcs: 3 });
const milk = productLine(2, 'Milk', { ml: 750 });
const rice = productLine(3, 'Rice', { g: 500 }, { status: 'at_home' });
const soap = oneOffLine(4, 'Soap');

beforeEach(() => {
  serveList([eggs, milk, rice, soap]);
  listServer.answerWrite = saveStatus;
});

const box = (name: string): HTMLInputElement =>
  screen.getByRole('checkbox', { name: new RegExp(`^${name}`) });

// Waits for the change to be shown, because the next tap starts from what is shown.
const tick = async (name: string): Promise<void> => {
  fireEvent.click(box(name));
  await settle();
};

// The names of the lines of each section, with a mark on the taken ones.
const shown = () =>
  screen.queryAllByRole('region').map((region) => [
    titleOf(region),
    within(region)
      .getAllByRole('listitem', { hidden: true })
      .map((item) => {
        const name = item.querySelector('span span')?.textContent;
        return item.querySelector<HTMLInputElement>('input')?.checked ? `${name} ✓` : name;
      }),
  ]);

const progressOf = (group: string) =>
  within(screen.getByRole('region', { name: group })).getByText(/ taken$/).textContent;

const sentStatuses = () => listServer.writes.map(({ body }) => body);

const atHome = ['Already at home', ['Rice']];
const untouched = [['Store A', ['Eggs', 'Milk']], ['Any store', ['Soap']], atHome];

describe('ticking a line', () => {
  it('takes it with one tap, moves it below the others, and undoes it with another', async () => {
    await openShoppingList();

    await tick('Eggs');
    expect(shown()).toEqual([['Store A', ['Milk', 'Eggs ✓']], ['Any store', ['Soap']], atHome]);
    await tick('Eggs');

    expect(shown()).toEqual(untouched);
    expect(listServer.writes.map(({ request }) => request)).toEqual([
      `PATCH /api/list-items/${eggs.id}`,
      `PATCH /api/list-items/${eggs.id}`,
    ]);
    expect(sentStatuses()).toEqual([{ status: 'taken' }, { status: 'open' }]);
  });

  it('works for extras, and names the line with its amount', async () => {
    await openShoppingList();

    expect(screen.getByRole('checkbox', { name: /Milk.*750 ml/ })).toBeTruthy();
    await tick('Soap');

    expect(box('Soap').checked).toBe(true);
    expect(screen.getByRole('button', { name: 'More actions for Soap (extra)' })).toBeTruthy();
  });

  it('offers no more actions for a taken menu line', async () => {
    await openShoppingList();

    await tick('Eggs');

    expect(screen.queryByRole('button', { name: 'More actions for Eggs' })).toBeNull();
    expect(screen.getByRole('button', { name: 'More actions for Milk' })).toBeTruthy();
  });

  it('shows the progress of each group, without the lines at home', async () => {
    await openShoppingList();
    expect(progressOf('Store A')).toBe('0 of 2 taken');

    await tick('Eggs');

    expect(progressOf('Store A')).toBe('1 of 2 taken');
    expect(progressOf('Any store')).toBe('0 of 1 taken');
    expect(screen.getByText('1 of 2')).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Already at home' })).queryByText(/ of /),
    ).toBeNull();
  });

  it('keeps the focus on the row that moves', async () => {
    await openShoppingList();
    box('Eggs').focus();

    await tick('Eggs');

    expect(document.activeElement).toBe(box('Eggs'));
  });

  it('never loses a tick or flickers while several are saved and updates arrive', async () => {
    const held = holdWrites();
    const { client } = await openShoppingList();
    const expected = [['Store A', ['Eggs ✓', 'Milk ✓']], ['Any store', ['Soap ✓']], atHome];

    await tick('Eggs');
    await tick('Milk');
    await tick('Soap');
    await act(() => client.invalidateQueries({ queryKey: queryKeys.list(menu.id) }));
    await settle();
    expect(shown()).toEqual(expected);

    for (const index of [2, 0, 1]) {
      const change = held[index];
      // oxlint-disable-next-line no-await-in-loop
      await act(async () => change?.answer(saveStatus(change.write)));
      expect(shown()).toEqual(expected);
    }
    await settle();
    expect(shown()).toEqual(expected);
    expect(screen.queryByText(/was not saved/)).toBeNull();
  });

  it('ends with the last choice after a quick tick and untick', async () => {
    const held = holdWrites();
    await openShoppingList();
    const answerNext = async (index: number): Promise<void> => {
      const change = held[index];
      await act(async () => change?.answer(saveStatus(change.write)));
      await settle();
      expect(box('Eggs').checked).toBe(false);
    };

    await tick('Eggs');
    await tick('Eggs');
    await answerNext(0);
    await answerNext(1);

    expect(sentStatuses()).toEqual([{ status: 'taken' }, { status: 'open' }]);
  });

  it('returns to the previous state after a failure, says so and offers a retry', async () => {
    listServer.answerWrite = () => new Response(null, { status: 500 });
    await openShoppingList();

    await tick('Eggs');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Eggs was not saved');
    expect(alert.closest('li')?.textContent).toContain('Eggs');
    expect(shown()).toEqual(untouched);

    listServer.answerWrite = saveStatus;
    fireEvent.click(screen.getByRole('button', { name: 'Try again to save Eggs' }));
    await settle();

    expect(box('Eggs').checked).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('gives up after 5 seconds', async () => {
    const timeout = controlStatusTimeout();
    await openShoppingList();
    await tick('Eggs');
    expect(box('Eggs').checked).toBe(true);

    await timeout.expire();

    expect((await screen.findByRole('alert')).textContent).toBe('Eggs was not saved');
    expect(box('Eggs').checked).toBe(false);
    timeout.restore();
  });
});

const chips = () =>
  within(screen.getByRole('navigation', { name: 'Show' }))
    .getAllByRole('link')
    .map((chip) => [
      chip.querySelector('[aria-hidden]:not(svg)')?.textContent,
      chip.getAttribute('aria-current') === 'true',
    ]);

const choose = async (chip: string): Promise<void> => {
  fireEvent.click(screen.getByRole('link', { name: new RegExp(`^${chip},`) }));
  await settle();
};

describe('the filter', () => {
  it('adds any store to a store, also for the lines at home, and keeps the choice in the URL', async () => {
    const { router } = await openShoppingList();
    expect(chips()).toEqual([
      ['All 3', true],
      ['Store A 2', false],
      ['Any store 1', false],
    ]);

    await choose('Any store');
    expect(router.state.location.search).toBe('?group=any');
    expect(router.state.historyAction).toBe('REPLACE');
    expect(shown()).toEqual([['Any store', ['Soap']]]);

    await choose('Store A');
    expect(router.state.location.search).toBe(`?group=${market.id}`);
    expect(shown()).toEqual([
      ['Store A', ['Eggs', 'Milk']],
      ['You can also get here', ['Soap']],
      atHome,
    ]);
    expect(progressOf('You can also get here')).toBe('0 of 1 taken');
    expect(chips()[1]).toEqual(['Store A 2', true]);

    await choose('All');
    expect(router.state.location.search).toBe('');
    expect(shown()).toEqual(untouched);
    expect(listServer.writes).toEqual([]);
  });

  it('is read from the URL', async () => {
    const { router } = await openShoppingList();

    await act(() => router.navigate(`/shopping/${menu.id}?group=any`));

    expect(shown()).toEqual([['Any store', ['Soap']]]);
    expect(chips()[2]).toEqual(['Any store 1', true]);
  });

  it('says that the chosen store has nothing of its own, and still shows any store', async () => {
    const { client } = await openShoppingList();
    await choose('Store A');

    listServer.lines = [soap, { ...rice, group: { kind: 'any' } }];
    await act(() => client.invalidateQueries({ queryKey: queryKeys.list(menu.id) }));
    await settle();

    expect(screen.getByText('This store has no lines of its own.')).toBeTruthy();
    expect(shown()).toEqual([['You can also get here', ['Soap']], atHome]);
  });

  it('says that its group has no lines any more, until all is chosen', async () => {
    const { client, router } = await openShoppingList();
    await choose('Any store');

    listServer.lines = [eggs];
    await act(() => client.invalidateQueries({ queryKey: queryKeys.list(menu.id) }));
    await settle();
    expect(screen.getByText('This group has no lines.')).toBeTruthy();
    expect(shown()).toEqual([]);
    await choose('All');

    expect(router.state.location.search).toBe('');
    expect(shown()).toEqual([['Store A', ['Eggs']]]);
    expect(screen.queryByText('This group has no lines.')).toBeNull();
  });
});

const open = () => chips().map(([text]) => text);

describe('the number of lines left', () => {
  it('changes with a tick, and stays on the chip at 0', async () => {
    await openShoppingList();
    expect(screen.getByRole('link', { name: 'Store A, 2 left' })).toBeTruthy();

    await tick('Eggs');
    expect(open()).toEqual(['All 2', 'Store A 1', 'Any store 1']);
    await tick('Soap');

    expect(open()).toEqual(['All 1', 'Store A 1', 'Any store 0']);
  });

  it('leaves out a line that turns out to be at home', async () => {
    await openShoppingList();

    fireEvent.click(screen.getByRole('button', { name: 'More actions for Milk' }));
    fireEvent.click(screen.getByRole('button', { name: 'Already at home' }));
    await settle();

    expect(open()).toEqual(['All 2', 'Store A 1', 'Any store 1']);
  });
});

it('ticks a line with a tap on its text', async () => {
  await openShoppingList();

  fireEvent.click(screen.getByText('750 ml'));
  await settle();

  expect(box('Milk').checked).toBe(true);
});

const storeOrder = () => shown().map(([title]) => title);

// The live region of the note, which screen readers hear the changes of.
const noteRegion = (): Element => {
  const region = document.querySelector('[aria-live="polite"]');
  if (region === null) {
    throw new Error('No live region');
  }
  return region;
};

const sentences = () => Array.from(noteRegion().children, (child) => child.textContent);

const taken = 'Everything from Store A is taken.';

const openStore = async () => {
  await openShoppingList();
  await choose('Store A');
  await tick('Eggs');
};

describe('a finished store', () => {
  it('is said in the region that was there, puts any store first and keeps the focus', async () => {
    await openStore();
    const region = noteRegion();
    expect(sentences()).toEqual([]);
    expect(storeOrder()).toEqual(['Store A', 'You can also get here', 'Already at home']);
    box('Milk').focus();

    await tick('Milk');

    expect(noteRegion()).toBe(region);
    expect(sentences()).toEqual([taken, '1 more you can get anywhere.']);
    expect(shown()).toEqual([
      ['You can also get here', ['Soap']],
      ['Store A', ['Eggs ✓', 'Milk ✓']],
      atHome,
    ]);
    expect(document.activeElement).toBe(box('Milk'));
  });

  it('keeps its first sentence while any store is ticked', async () => {
    await openStore();
    await tick('Milk');
    const first = noteRegion().firstElementChild;

    await tick('Soap');

    expect(sentences()).toEqual([taken]);
    expect(noteRegion().firstElementChild).toBe(first);
  });

  it('is brought back by an untick', async () => {
    await openStore();
    await tick('Milk');

    await tick('Milk');

    expect(sentences()).toEqual([]);
    expect(storeOrder()).toEqual(['Store A', 'You can also get here', 'Already at home']);
  });

  it('is said again when it is chosen again', async () => {
    await openStore();
    await tick('Milk');
    await choose('All');
    expect(sentences()).toEqual([]);

    await choose('Store A');

    expect(sentences()).toEqual([taken, '1 more you can get anywhere.']);
  });
});
