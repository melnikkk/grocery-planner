import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Menu, MenuDish } from '@grocery-planner/shared';
import { apiError, json } from '@/test-support/api-responses';
import { settle } from '@/test-support/list-server';
import { click, openMenu, refresh } from '@/test-support/menu-pages';
import {
  christmas,
  menuServer,
  pizza,
  pizzaDish,
  serveMenus,
  soup,
  soupDish,
  withDishes,
} from '@/test-support/menu-server';

beforeEach(serveMenus);

const deletedPizzaDish: MenuDish = {
  ...pizzaDish,
  recipe: { ...pizzaDish.recipe, deleted: true },
};

const row = (name: string): HTMLElement =>
  screen.getByRole('button', { name: new RegExp(`^${name}.*portion`) });

const openDish = (name: string) => {
  fireEvent.click(row(name));
  return within(screen.getByRole('dialog', { name }));
};

const tap = async (name: string): Promise<void> => {
  click(name);
  await settle();
};

const chooseDay = (name: string): void => {
  fireEvent.click(screen.getByRole('radio', { name }));
};

const chosenDay = (): string | null | undefined =>
  screen.getByRole<HTMLInputElement>('radio', { checked: true }).parentElement?.textContent;

const shownPortions = (): string | null =>
  within(screen.getByRole('dialog')).getByRole('status').textContent;

// The headings and the dishes in the order they are shown, empty days included.
const lines = (): Array<string | null | undefined> =>
  Array.from(
    screen.getAllByRole('button', { name: /\d portions?$/, hidden: true })[0]?.parentElement
      ?.parentElement?.children ?? [],
    (child) => child.querySelector('button span span')?.textContent ?? child.textContent,
  );

const plan = () => lines().filter((line) => !line?.endsWith('Nothing yet'));

const dishUrl = (dish: MenuDish): string => `/api/menus/${christmas.id}/dishes/${dish.id}`;

const changeRequest = (dish: MenuDish, body: Partial<Pick<MenuDish, 'portions' | 'day'>>) => ({
  request: `PATCH ${dishUrl(dish)}`,
  body,
});

const save = (dish: MenuDish, change: Partial<MenuDish>) => () => {
  withDishes([{ ...dish, ...change }, soupDish]);
  return json(200, { ...dish, ...change });
};

describe('a dish', () => {
  it('is one row with its name and portions, without controls', async () => {
    await openMenu();

    expect([row('Pizza').textContent, row('Soup').textContent]).toEqual([
      'Pizza4 portions',
      'Soup1 portion',
    ]);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens a sheet with its recipe, and closes it with Done', async () => {
    await openMenu();

    const sheet = openDish('Pizza');

    expect(sheet.getByRole('link', { name: 'Open recipe' }).getAttribute('href')).toBe(
      `/recipes/${pizza.id}`,
    );
    fireEvent.click(sheet.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(menuServer.writes).toEqual([]);
  });

  it('says that its recipe was deleted instead of linking to it', async () => {
    await openMenu({ ...christmas, dishes: [deletedPizzaDish] });

    const sheet = openDish('Pizza');

    expect(sheet.getByText('This recipe was deleted.')).toBeTruthy();
    expect(sheet.queryByRole('link', { name: 'Open recipe' })).toBeNull();
  });

  it('says so in the open sheet when someone else deletes the recipe', async () => {
    await openMenu();
    const sheet = openDish('Pizza');
    withDishes([deletedPizzaDish, soupDish]);

    await refresh();

    expect(sheet.getByText('This recipe was deleted.')).toBeTruthy();
    expect(sheet.queryByRole('link', { name: 'Open recipe' })).toBeNull();
  });
});

describe('changing portions', () => {
  it('saves each tap at once and shows the number in the sheet and on the row', async () => {
    await openMenu();
    const answer = Promise.withResolvers<Response>();
    menuServer.answerWrite = () => answer.promise;
    openDish('Pizza');

    await tap('More portions');

    expect(shownPortions()).toBe('5');
    expect(screen.getByRole('button', { name: /^Pizza/, hidden: true }).textContent).toBe(
      'Pizza5 portions',
    );
    expect(menuServer.writes).toEqual([changeRequest(pizzaDish, { portions: 5 })]);
    await act(async () => {
      answer.resolve(save(pizzaDish, { portions: 5 })());
    });
    await settle();
    expect(shownPortions()).toBe('5');
    expect(screen.queryByText('Not saved')).toBeNull();
  });

  it('ends at the right number after repeated taps, sent one after another', async () => {
    await openMenu();
    const first = Promise.withResolvers<Response>();
    menuServer.answerWrite = () => first.promise;
    openDish('Pizza');

    await tap('More portions');
    await tap('More portions');
    await tap('More portions');
    await tap('Fewer portions');

    expect(shownPortions()).toBe('6');
    expect(menuServer.writes).toEqual([changeRequest(pizzaDish, { portions: 5 })]);
    menuServer.answerWrite = save(pizzaDish, { portions: 6 });
    await act(async () => {
      first.resolve(json(200, { ...pizzaDish, portions: 5 }));
    });
    await waitFor(() => expect(menuServer.writes).toHaveLength(4));
    await settle();
    expect(menuServer.writes.map(({ body }) => body)).toEqual(
      [5, 6, 7, 6].map((portions) => ({ portions })),
    );
    expect(shownPortions()).toBe('6');
  });

  it.each([
    ['below one', 'Fewer portions', 1],
    ['above the maximum', 'More portions', 1000],
  ])('does not go %s, and keeps the button focusable', async (_limit, name, portions) => {
    await openMenu({ ...christmas, dishes: [{ ...pizzaDish, portions }] });
    openDish('Pizza');
    const button = screen.getByRole<HTMLButtonElement>('button', { name });

    await tap(name);

    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.disabled).toBe(false);
    expect(shownPortions()).toBe(portions.toString());
    expect(menuServer.writes).toEqual([]);
  });

  it('takes a live update while the sheet is open', async () => {
    await openMenu();
    openDish('Pizza');
    withDishes([{ ...pizzaDish, portions: 9 }, soupDish]);

    await refresh();

    expect(shownPortions()).toBe('9');
  });

  it('keeps the number when saving fails, and tries again from the sheet', async () => {
    await openMenu();
    openDish('Pizza');

    await tap('More portions');

    expect((await screen.findByRole('alert')).textContent).toBe('Not saved');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(shownPortions()).toBe('5');
    menuServer.answerWrite = save(pizzaDish, { portions: 5 });
    click('Try again to save the portions of Pizza');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByText('Not saved')).toBeNull());
    expect(menuServer.writes).toEqual([
      changeRequest(pizzaDish, { portions: 5 }),
      changeRequest(pizzaDish, { portions: 5 }),
    ]);
  });

  it('shows a failure on the row when it arrives after the sheet was closed', async () => {
    await openMenu();
    const answer = Promise.withResolvers<Response>();
    menuServer.answerWrite = () => answer.promise;
    openDish('Pizza');
    await tap('More portions');
    click('Done');

    await act(async () => {
      answer.resolve(apiError(500, 'INTERNAL_ERROR'));
    });

    expect((await screen.findByRole('alert')).textContent).toBe('Not saved');
    expect(row('Pizza').textContent).toBe('Pizza5 portions');
    menuServer.answerWrite = save(pizzaDish, { portions: 5 });
    click('Try again to save the portions of Pizza');
    expect(document.activeElement).toBe(row('Pizza'));
    await waitFor(() => expect(screen.queryByText('Not saved')).toBeNull());
    expect(row('Pizza').textContent).toBe('Pizza5 portions');
    expect(menuServer.writes).toHaveLength(2);
  });

  it('drops the failure when the refetch shows that the number was saved', async () => {
    await openMenu();
    menuServer.answerWrite = () => {
      withDishes([{ ...pizzaDish, portions: 5 }, soupDish]);
      return Promise.reject(new TypeError('offline'));
    };
    openDish('Pizza');

    await tap('More portions');
    await settle();

    expect(shownPortions()).toBe('5');
    expect(screen.queryByText('Not saved')).toBeNull();
  });
});

describe('the days of a menu', () => {
  it('groups the dishes by day in date order, with any day last', async () => {
    await openMenu({
      ...christmas,
      dishes: [
        { ...pizzaDish, day: '2027-01-01' },
        soupDish,
        { ...soupDish, id: pizza.id, day: '2026-12-24' },
        { ...pizzaDish, id: soup.id, day: '2027-01-01' },
      ],
    });

    expect(plan()).toEqual([
      'Thu 24 Dec 2026',
      'Soup',
      'Fri 1 Jan 2027',
      'Pizza',
      'Pizza',
      'Any day',
      'Soup',
    ]);
  });

  it('offers any day and every day of the menu, read out with its full date', async () => {
    await openMenu();

    openDish('Pizza');

    expect(screen.getAllByRole('radio')).toHaveLength(12);
    expect(screen.getByRole('radio', { name: 'Thu 24 Dec 2026' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Sun 3 Jan 2027' })).toBeTruthy();
    expect(screen.getByText('Fri 25')).toBeTruthy();
    expect(chosenDay()).toBe('Any day');
  });

  it('assigns, moves and unassigns a dish while the sheet stays open', async () => {
    await openMenu();
    openDish('Pizza');
    const dialog = screen.getByRole('dialog');

    menuServer.answerWrite = save(pizzaDish, { day: '2026-12-24' });
    chooseDay('Thu 24 Dec 2026');
    await waitFor(() => expect(plan()).toEqual(['Thu 24 Dec 2026', 'Pizza', 'Any day', 'Soup']));
    menuServer.answerWrite = save(pizzaDish, { day: '2026-12-25' });
    chooseDay('Fri 25 Dec 2026');
    await waitFor(() => expect(plan()).toEqual(['Fri 25 Dec 2026', 'Pizza', 'Any day', 'Soup']));
    menuServer.answerWrite = save(pizzaDish, { day: null });
    chooseDay('Any day');
    await waitFor(() => expect(plan()).toEqual(['Pizza', 'Soup']));

    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(menuServer.writes).toEqual(
      ['2026-12-24', '2026-12-25', null].map((day) => changeRequest(pizzaDish, { day })),
    );
  });

  it('keeps the sheet open when someone else moves the dish', async () => {
    await openMenu();
    openDish('Pizza');
    const dialog = screen.getByRole('dialog');
    withDishes([pizzaDish, { ...soupDish, day: '2026-12-24' }]);

    await refresh();

    expect(plan()).toEqual(['Thu 24 Dec 2026', 'Soup', 'Any day', 'Pizza']);
    expect(screen.getByRole('dialog')).toBe(dialog);
  });

  it('shows the choice at once, and keeps it with a retry when saving fails', async () => {
    await openMenu();
    openDish('Pizza');

    chooseDay('Thu 24 Dec 2026');
    await settle();

    expect((await screen.findByRole('alert')).textContent).toBe('Not saved');
    expect(chosenDay()).toBe('Thu 24');
    menuServer.answerWrite = save(pizzaDish, { day: '2026-12-24' });
    click('Try again to save the day of Pizza');
    await waitFor(() => expect(screen.queryByText('Not saved')).toBeNull());
    expect(chosenDay()).toBe('Thu 24');
    expect(menuServer.writes).toHaveLength(2);
  });

  it('keeps a failed unassignment, although the day is empty', async () => {
    await openMenu({ ...christmas, dishes: [{ ...pizzaDish, day: '2026-12-24' }] });
    openDish('Pizza');

    chooseDay('Any day');

    expect((await screen.findByRole('alert')).textContent).toBe('Not saved');
    expect(chosenDay()).toBe('Any day');
  });

  it('shows the saved day, without a retry, when the day left the menu', async () => {
    await openMenu();
    menuServer.answerWrite = () => {
      menuServer.menus = [{ ...christmas, startDate: '2026-12-25' }];
      return apiError(409, 'DAY_OUTSIDE_MENU');
    };
    openDish('Pizza');

    chooseDay('Thu 24 Dec 2026');

    await waitFor(() => expect(screen.getAllByRole('radio')).toHaveLength(11));
    expect(screen.getByRole('alert').textContent).toBe(
      'Not saved. That day is no longer in the menu.',
    );
    expect(chosenDay()).toBe('Any day');
    expect(screen.queryByRole('button', { name: /^Try again/ })).toBeNull();
  });

  it('keeps a portions change when saving the day fails', async () => {
    await openMenu();
    openDish('Pizza');
    chooseDay('Thu 24 Dec 2026');
    await screen.findByRole('alert');

    menuServer.answerWrite = save(pizzaDish, { portions: 5 });
    await tap('More portions');
    await settle();

    expect(shownPortions()).toBe('5');
    expect(chosenDay()).toBe('Thu 24');
    expect(screen.getByRole('button', { name: 'Try again to save the day of Pizza' })).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Try again to save the portions of Pizza' }),
    ).toBeNull();
  });
});

const threeDays: Menu = {
  ...christmas,
  endDate: '2026-12-26',
  dishes: [{ ...pizzaDish, day: '2026-12-25' }],
};

const plus = (day: string) => screen.getByRole('button', { name: `Add a dish on ${day}` });

const openAdding = async (button: HTMLElement) => {
  fireEvent.click(button);
  const dialog = within(screen.getByRole('dialog'));
  await waitFor(() => expect(dialog.queryByText(/^Loading/)).toBeNull());
  return dialog;
};

const addSoup = () => {
  menuServer.menus = [{ ...threeDays, dishes: [...threeDays.dishes, soupDish] }];
  return json(201, soupDish);
};

describe('the free days of a menu', () => {
  it('shows every day once a dish has one, each with its own plus', async () => {
    await openMenu(threeDays);

    expect(lines()).toEqual([
      'Thu 24 Dec 2026Nothing yet',
      'Fri 25 Dec 2026',
      'Pizza',
      'Sat 26 Dec 2026Nothing yet',
    ]);
    expect(screen.getAllByRole('button', { name: /^Add a dish on/ })).toHaveLength(3);
    expect(plus('Thu 24 Dec 2026')).toBeTruthy();
  });

  it('offers no plus for any day', async () => {
    await openMenu({ ...threeDays, dishes: [...threeDays.dishes, soupDish] });

    expect(lines().slice(-2)).toEqual(['Any day', 'Soup']);
    expect(screen.getAllByRole('button', { name: /^Add a dish on/ })).toHaveLength(3);
  });

  it('is a plain list without headings while no dish has a day', async () => {
    await openMenu();

    expect(lines()).toEqual(['Pizza', 'Soup']);
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Add a dish on/ })).toBeNull();
  });

  it('adds a dish on the day of the plus, and returns the focus to it', async () => {
    await openMenu(threeDays);
    menuServer.answerWrite = addSoup;
    const button = plus('Thu 24 Dec 2026');

    const dialog = await openAdding(button);
    expect(dialog.getByRole('heading', { name: 'Add a dish on Thu 24 Dec 2026' })).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: 'Soup' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(menuServer.writes).toEqual([
      {
        request: `POST /api/menus/${christmas.id}/dishes`,
        body: { recipeId: soup.id, day: '2026-12-24' },
      },
    ]);
    expect(document.activeElement).toBe(button);
  });

  it('adds a dish without a day from the main button', async () => {
    await openMenu(threeDays);
    menuServer.answerWrite = addSoup;

    const dialog = await openAdding(screen.getByRole('button', { name: 'Add dish' }));
    expect(dialog.getByRole('heading', { name: 'Add a dish' })).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: 'Soup' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(menuServer.writes.map(({ body }) => body)).toEqual([{ recipeId: soup.id }]);
  });

  it('returns the focus to the plus when adding is cancelled', async () => {
    await openMenu(threeDays);
    const button = plus('Sat 26 Dec 2026');
    await openAdding(button);

    click('Cancel');

    expect(document.activeElement).toBe(button);
  });

  it('keeps the dialog when its day leaves the menu, then focuses Add dish', async () => {
    await openMenu(threeDays);
    const dialog = await openAdding(plus('Thu 24 Dec 2026'));
    menuServer.answerWrite = () => {
      menuServer.menus = [{ ...threeDays, startDate: '2026-12-25' }];
      return apiError(409, 'DAY_OUTSIDE_MENU');
    };

    fireEvent.click(dialog.getByRole('button', { name: 'Soup' }));

    expect((await dialog.findByRole('alert')).textContent).toBe(
      'Not saved. That day is no longer in the menu.',
    );
    await settle();
    expect(screen.queryByRole('button', { name: /on Thu 24 Dec 2026$/, hidden: true })).toBeNull();
    click('Cancel');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add dish' }));
  });

  it('moves the focus to Add dish when someone else removes the focused day', async () => {
    await openMenu(threeDays);
    plus('Thu 24 Dec 2026').focus();
    menuServer.menus = [{ ...threeDays, startDate: '2026-12-25' }];

    await refresh();

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add dish' }));
  });

  it('returns to the plain list when the last dish with a day loses it', async () => {
    await openMenu({ ...christmas, dishes: [{ ...pizzaDish, day: '2026-12-25' }, soupDish] });
    menuServer.answerWrite = save(pizzaDish, { day: null });
    const pizzaRow = row('Pizza');
    openDish('Pizza');

    chooseDay('Any day');

    await waitFor(() => expect(lines()).toEqual(['Pizza', 'Soup']));
    expect(screen.queryByRole('heading', { level: 2, hidden: true, name: /2026/ })).toBeNull();
    click('Done');
    expect(row('Pizza')).toBe(pizzaRow);
    expect(document.activeElement).toBe(pizzaRow);
  });
});

describe('removing a dish', () => {
  it('needs no confirmation, closes the sheet and moves focus to Add dish', async () => {
    await openMenu();
    menuServer.answerWrite = () => {
      withDishes([soupDish]);
      return new Response(null, { status: 204 });
    };
    openDish('Pizza');

    click('Remove from menu');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Pizza/ })).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add dish' }));
    expect(menuServer.writes).toEqual([
      { request: `DELETE ${dishUrl(pizzaDish)}`, body: undefined },
    ]);
  });

  it('keeps the dish and the focus on it, and says so, when it fails', async () => {
    await openMenu();
    openDish('Pizza');

    click('Remove from menu');

    expect((await screen.findByRole('alert')).textContent).toContain('Not removed');
    expect(document.activeElement).toBe(row('Pizza'));
  });

  it('closes the sheet and moves focus when someone else removes the dish', async () => {
    await openMenu();
    openDish('Pizza');
    withDishes([soupDish]);

    await refresh();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add dish' }));
  });
});

// Answers the removal with a menu without that dish.
const removeFrom =
  (...left: Array<MenuDish>) =>
  () => {
    withDishes(left);
    return new Response(null, { status: 204 });
  };

const removeDish = async (dish: MenuDish, ...left: Array<MenuDish>): Promise<void> => {
  menuServer.answerWrite = removeFrom(...left);
  openDish(dish.recipe.name);
  click('Remove from menu');
  await screen.findByRole('button', { name: 'Undo' });
  await settle();
};

const restore = (dish: MenuDish) => () => {
  withDishes([soupDish, dish]);
  return json(201, dish);
};

const addRequest = (dish: MenuDish, fields: Pick<MenuDish, 'portions' | 'day'>) => ({
  request: `POST /api/menus/${christmas.id}/dishes`,
  body: { recipeId: dish.recipe.id, ...fields },
});

const notices = (): Array<string | null> =>
  screen.queryAllByText(/was removed$/, { selector: 'p' }).map((notice) => notice.textContent);

const planned = { ...pizzaDish, portions: 7, day: '2026-12-25' };

describe('undoing a removal', () => {
  it('says which dish went, before the Add dish button, and announces it', async () => {
    await openMenu();

    await removeDish(pizzaDish, soupDish);

    expect(notices()).toEqual(['Pizza was removed']);
    expect(screen.getByText('Pizza was removed', { selector: 'output' })).toBeTruthy();
    const add = screen.getByRole('button', { name: 'Add dish' });
    expect(document.activeElement).toBe(add);
    const undo = screen.getByRole('button', { name: 'Undo' });
    expect(undo.compareDocumentPosition(add)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('adds the dish again with its recipe, portions and day', async () => {
    await openMenu({ ...christmas, dishes: [planned, soupDish] });
    await removeDish(planned, soupDish);
    menuServer.answerWrite = restore(planned);

    click('Undo');

    await waitFor(() => expect(notices()).toEqual([]));
    expect(row('Pizza').textContent).toBe('Pizza7 portions');
    expect(menuServer.writes.at(-1)).toEqual(
      addRequest(planned, { portions: 7, day: '2026-12-25' }),
    );
    expect(screen.getByText('Pizza was added back').tagName).toBe('OUTPUT');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add dish' }));
  });

  it('keeps portions that were still being saved when the dish was removed', async () => {
    await openMenu();
    openDish('Pizza');
    await tap('More portions');
    await screen.findByRole('alert');
    menuServer.answerWrite = removeFrom(soupDish);
    click('Remove from menu');
    await screen.findByRole('button', { name: 'Undo' });
    menuServer.answerWrite = restore({ ...pizzaDish, portions: 5 });

    click('Undo');

    await waitFor(() => expect(notices()).toEqual([]));
    expect(menuServer.writes.at(-1)).toEqual(addRequest(pizzaDish, { portions: 5, day: null }));
  });

  it('puts the dish on any day when its day has left the menu', async () => {
    await openMenu({ ...christmas, dishes: [planned, soupDish] });
    await removeDish(planned, soupDish);
    menuServer.menus = [{ ...christmas, startDate: '2026-12-26', dishes: [soupDish] }];
    await refresh();
    menuServer.answerWrite = restore({ ...planned, day: null });

    click('Undo');

    await waitFor(() => expect(notices()).toEqual([]));
    expect(menuServer.writes.at(-1)).toEqual(addRequest(planned, { portions: 7, day: null }));
  });

  it('can try again when the day left the menu without the app knowing', async () => {
    await openMenu({ ...christmas, dishes: [planned, soupDish] });
    await removeDish(planned, soupDish);
    menuServer.answerWrite = () => {
      menuServer.menus = [{ ...christmas, startDate: '2026-12-26', dishes: [soupDish] }];
      return apiError(409, 'DAY_OUTSIDE_MENU');
    };
    click('Undo');
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Not saved. That day is no longer in the menu.',
    );
    await settle();
    menuServer.answerWrite = restore({ ...planned, day: null });

    click('Undo');

    await waitFor(() => expect(notices()).toEqual([]));
    expect(menuServer.writes.at(-1)).toEqual(addRequest(planned, { portions: 7, day: null }));
  });

  it.each([
    ['RECIPE_NOT_FOUND', 409, 'Not saved. This recipe was deleted.'],
    ['INTERNAL_ERROR', 500, 'Not saved. Check your connection and try again.'],
  ])('keeps the notice and explains %s', async (code, status, message) => {
    await openMenu();
    await removeDish(pizzaDish, soupDish);
    menuServer.answerWrite = () => apiError(status, code);
    const undo = screen.getByRole('button', { name: 'Undo' });

    fireEvent.click(undo);

    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(notices()).toEqual(['Pizza was removed']);
    expect(document.activeElement).toBe(undo);
  });

  it('can be dismissed, which moves focus to Add dish', async () => {
    await openMenu();
    await removeDish(pizzaDish, soupDish);

    click('Dismiss');

    expect(notices()).toEqual([]);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add dish' }));
    expect(menuServer.writes).toHaveLength(1);
  });

  it('offers only the dish removed last, without the earlier failure', async () => {
    await openMenu();
    await removeDish(pizzaDish, soupDish);
    menuServer.answerWrite = () => apiError(500, 'INTERNAL_ERROR');
    click('Undo');
    await screen.findByRole('alert');

    await removeDish(soupDish);

    expect(notices()).toEqual(['Soup was removed']);
    expect(screen.queryByRole('alert')).toBeNull();
    menuServer.answerWrite = () => {
      withDishes([soupDish]);
      return json(201, soupDish);
    };
    click('Undo');
    await waitFor(() => expect(notices()).toEqual([]));
    expect(menuServer.writes.at(-1)).toEqual(addRequest(soupDish, { portions: 1, day: null }));
  });

  it('is not offered when the removal fails', async () => {
    await openMenu();
    openDish('Pizza');

    click('Remove from menu');

    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });
});

const askToRemove = async () => {
  await openMenu({ ...christmas, dishes: [deletedPizzaDish, soupDish] });
  openDish('Pizza');
  click('Remove from menu');
  return within(screen.getByRole('alertdialog', { name: 'Remove Pizza from the menu?' }));
};

describe('removing a dish whose recipe was deleted', () => {
  it('asks first, in place of the sheet, and says why', async () => {
    const confirmation = await askToRemove();

    expect(
      confirmation.getByText('It cannot be put back, because its recipe was deleted.'),
    ).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(menuServer.writes).toEqual([]);
  });

  it('keeps the dish when cancelled', async () => {
    await askToRemove();

    click('Cancel');

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(row('Pizza')).toBeTruthy();
    expect(menuServer.writes).toEqual([]);
  });

  it('removes it, announces it and offers no Undo once confirmed', async () => {
    await askToRemove();
    menuServer.answerWrite = removeFrom(soupDish);

    click('Remove');

    expect(await screen.findByText('Pizza was removed', { selector: 'output' })).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Pizza/ })).toBeNull();
    expect(notices()).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(menuServer.writes).toEqual([
      { request: `DELETE ${dishUrl(pizzaDish)}`, body: undefined },
    ]);
  });

  it('announces the removal when the row has left before it is answered', async () => {
    await askToRemove();
    const { promise, resolve } = Promise.withResolvers<Response>();
    menuServer.answerWrite = () => promise;
    const confirm = screen.getByRole('button', { name: 'Remove' });
    confirm.focus();
    fireEvent.click(confirm);
    await settle();
    withDishes([soupDish]);
    await refresh();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Pizza/ })).toBeNull();
    expect(screen.queryByText('Pizza was removed')).toBeNull();

    await act(async () => {
      resolve(new Response(null, { status: 204 }));
      await settle();
    });

    expect(await screen.findByText('Pizza was removed', { selector: 'output' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add dish' }));
  });

  it('says in the dialog that it failed, and only there', async () => {
    const confirmation = await askToRemove();

    click('Remove');

    expect((await confirmation.findByRole('alert')).textContent).toBe(
      'Not removed. Check your connection and try again.',
    );
    click('Cancel');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(row('Pizza')).toBeTruthy();
  });

  it('takes away the notice for a dish removed before it', async () => {
    await openMenu({ ...christmas, dishes: [deletedPizzaDish, soupDish] });
    await removeDish(soupDish, deletedPizzaDish);
    menuServer.answerWrite = removeFrom();
    openDish('Pizza');

    click('Remove from menu');
    click('Remove');

    expect(await screen.findByText('Pizza was removed', { selector: 'output' })).toBeTruthy();
    expect(notices()).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });
});
