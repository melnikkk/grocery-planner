import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ListLine } from '@grocery-planner/shared';
import { apiError, json } from '@/test-support/api-responses';
import { settle } from '@/test-support/list-server';
import { receive, click, openMenu, refresh, renderAt } from '@/test-support/menu-pages';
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
import { oneOffLine, productLine } from '@/test-support/shopping-list';

const range = '24 Dec 2026 – 3 Jan 2027';

beforeEach(serveMenus);

const fill = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const dishRows = () => screen.getAllByRole('button', { name: /portions?$/ });

const openAddDish = async () => {
  click('Add dish');
  const dialog = within(screen.getByRole('dialog'));
  await waitFor(() => expect(dialog.queryByText(/^Loading/)).toBeNull());
  return dialog;
};

const rows = () => screen.getAllByRole('listitem').map((item) => item.textContent);

describe('the menu list', () => {
  it('says what belongs there and offers to add one', async () => {
    await renderAt('/menus');

    expect(screen.getByText(/No menus yet/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Add menu' }).getAttribute('href')).toBe('/menus/new');
  });

  it('links to each menu, in the order of the server', async () => {
    const oneDay = { ...christmas, id: pizza.id, startDate: '2026-09-01', endDate: '2026-09-01' };
    menuServer.menus = [christmas, oneDay];

    await renderAt('/menus');

    expect(rows()).toEqual([
      expect.stringMatching(new RegExp(`^${range}`)),
      expect.stringMatching(/^1 Sept? 2026/),
    ]);
    expect(screen.getByRole('link', { name: new RegExp(`^${range}`) }).getAttribute('href')).toBe(
      `/menus/${christmas.id}`,
    );
  });

  it('shows the dishes of a menu, each name once, and marks the current one', async () => {
    menuServer.menus = [{ ...christmas, current: true, dishes: [pizzaDish, soupDish, pizzaDish] }];

    await renderAt('/menus');

    expect(rows()).toEqual([`${range}, Now, Pizza, Soup, Nothing to buy`]);
  });

  it('says when a menu has no dishes', async () => {
    menuServer.menus = [{ ...christmas, dishes: [] }];

    await renderAt('/menus');

    expect(rows()).toEqual([`${range}, No dishes yet, Nothing to buy`]);
  });

  it.each([
    [0, 0, 'Nothing to buy'],
    [0, 6, '0 of 6 bought'],
    [3, 3, '3 of 6 bought'],
    [6, 0, 'Shopping done'],
  ])('tells %i taken and %i open lines as "%s"', async (taken, open, progress) => {
    menuServer.menus = [{ ...christmas, dishes: [] }];
    menuServer.shopping.set(christmas.id, { taken, open });

    await renderAt('/menus');

    expect(rows()).toEqual([`${range}, No dishes yet, ${progress}`]);
  });

  it('follows the ticks that others make', async () => {
    menuServer.menus = [{ ...christmas, dishes: [] }];
    menuServer.shopping.set(christmas.id, { taken: 0, open: 1 });
    await renderAt('/menus');
    menuServer.shopping.set(christmas.id, { taken: 1, open: 0 });

    await receive({ topic: 'list', menuId: christmas.id });

    expect(rows()).toEqual([`${range}, No dishes yet, Shopping done`]);
  });
});

describe('creating a menu', () => {
  it('starts blank, saves and replaces the form with the menu', async () => {
    menuServer.answerWrite = () => {
      menuServer.menus = [{ ...christmas, dishes: [] }];
      return json(201, menuServer.menus[0]);
    };
    const router = await renderAt('/menus/new');
    expect(screen.getByLabelText<HTMLInputElement>('Start date').value).toBe('');
    expect(screen.getByLabelText<HTMLInputElement>('End date').value).toBe('');
    fill('Start date', christmas.startDate);
    fill('End date', christmas.endDate);

    click('Save');

    expect(await screen.findByRole('heading', { name: range })).toBeTruthy();
    expect(screen.getByText(/No dishes yet/)).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/menus/${christmas.id}`);
    expect(router.state.historyAction).toBe('REPLACE');
    expect(menuServer.writes).toEqual([
      {
        request: 'POST /api/menus',
        body: { startDate: christmas.startDate, endDate: christmas.endDate },
      },
    ]);
  });

  it.each([
    ['2026-12-24', '2026-12-23', 'The end date cannot be before the start date'],
    ['2026-12-24', '', 'Enter a date'],
  ])('explains %s to "%s" instead of sending it', async (startDate, endDate, message) => {
    await renderAt('/menus/new');
    fill('Start date', startDate);
    fill('End date', endDate);

    click('Save');

    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(screen.getByLabelText('End date').getAttribute('aria-invalid')).toBe('true');
    expect(menuServer.writes).toEqual([]);
  });

  it('keeps the dates when saving fails', async () => {
    await renderAt('/menus/new');
    fill('Start date', christmas.startDate);
    fill('End date', christmas.endDate);

    click('Save');

    expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
    expect(screen.getByLabelText<HTMLInputElement>('Start date').value).toBe(christmas.startDate);
    expect(screen.getByLabelText<HTMLInputElement>('End date').value).toBe(christmas.endDate);
  });
});

describe('a menu', () => {
  it('shows its dates and its dishes with their portions', async () => {
    await openMenu();

    expect(screen.getByRole('heading', { level: 1, name: range })).toBeTruthy();
    expect(dishRows().map((row) => row.textContent)).toEqual(['Pizza4 portions', 'Soup1 portion']);
    expect(screen.getByRole('link', { name: 'Back to menus' }).getAttribute('href')).toBe('/menus');
  });

  it('says when it does not exist', async () => {
    await renderAt(`/menus/${christmas.id}`);

    expect((await screen.findByRole('alert')).textContent).toBe('This menu does not exist.');
    expect(screen.getByRole('heading', { name: 'Menu not found' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^More actions/ })).toBeNull();
  });
});

describe('the header of a menu', () => {
  it('opens the actions of the menu, the same as its row has', async () => {
    await openMenu();
    expect(screen.queryByRole('link', { name: 'Change dates' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull();

    const sheet = openActions();

    const actions = sheet.getByText('Cancel').parentElement?.children ?? [];
    expect(Array.from(actions, (action) => action.textContent)).toEqual([
      'Open shopping list',
      'Change dates',
      'Copy menu',
      'Delete',
      'Cancel',
    ]);
    fireEvent.click(sheet.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('heads the days right below the dates', async () => {
    const day = christmas.startDate;
    await openMenu({ ...christmas, endDate: day, dishes: [{ ...pizzaDish, day }] });

    expect(screen.getAllByRole('heading').map((heading) => heading.tagName)).toEqual(['H1', 'H2']);
  });
});

const listRow = () => screen.getByRole('link', { name: /^Shopping list/ });

describe('the link to the shopping list', () => {
  const lines: Array<ListLine> = [
    productLine(1, 'Eggs', { pcs: 3 }),
    productLine(2, 'Milk', { ml: 750 }, { status: 'taken' }),
    productLine(3, 'Salt', {}, { status: 'at_home' }),
    oneOffLine(4, 'Napkins'),
  ];

  it('leads to the list and counts the lines still to buy', async () => {
    menuServer.answerList = () => json(200, lines);

    await openMenu();

    await waitFor(() => expect(listRow().textContent).toBe('Shopping list: 2 to buy'));
    expect(listRow().getAttribute('href')).toBe(`/shopping/${christmas.id}`);
  });

  it('says that there is nothing to buy', async () => {
    menuServer.answerList = () => json(200, lines.slice(1, 3));

    await openMenu();

    await waitFor(() => expect(listRow().textContent).toBe('Shopping list: nothing to buy'));
  });

  it.each([
    ['is loading', () => new Promise<Response>(() => undefined)],
    ['cannot be loaded', () => apiError(500, 'INTERNAL_ERROR')],
  ])('gives no number while the list %s', async (_name, answer) => {
    menuServer.answerList = answer;
    menuServer.menus = [christmas];

    await renderAt(`/menus/${christmas.id}`).catch(() => undefined);

    expect(listRow().textContent).toBe('Shopping list');
    expect(listRow().getAttribute('href')).toBe(`/shopping/${christmas.id}`);
  });
});

describe('adding a dish', () => {
  it('takes one tap, also for a recipe that the menu already has', async () => {
    await openMenu({ ...christmas, dishes: [pizzaDish] });
    const again = { ...pizzaDish, id: soupDish.id };
    menuServer.answerWrite = () => {
      withDishes([pizzaDish, again]);
      return json(201, again);
    };
    const dialog = await openAddDish();

    fireEvent.click(dialog.getByRole('button', { name: 'Pizza' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(dishRows()).toHaveLength(2);
    expect(menuServer.writes).toEqual([
      { request: `POST /api/menus/${christmas.id}/dishes`, body: { recipeId: pizza.id } },
    ]);
  });

  it('finds a recipe by part of its name', async () => {
    await openMenu();
    const dialog = await openAddDish();

    fireEvent.change(dialog.getByLabelText('Search recipes'), { target: { value: 'ou' } });

    expect(dialog.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Soup']);
  });

  it('says in the dialog that the recipe was deleted', async () => {
    await openMenu();
    menuServer.answerWrite = () => {
      menuServer.recipes = [soup];
      return apiError(409, 'RECIPE_NOT_FOUND');
    };
    const dialog = await openAddDish();

    fireEvent.click(dialog.getByRole('button', { name: 'Pizza' }));

    const alert = await dialog.findByRole('alert');
    expect(alert.textContent).toBe('Not saved. This recipe was deleted.');
    expect(document.activeElement).toBe(alert);
    await waitFor(() => expect(dialog.queryByRole('button', { name: 'Pizza' })).toBeNull());
  });

  it('offers to add a recipe when there is none', async () => {
    menuServer.recipes = [];
    await openMenu();

    const dialog = await openAddDish();

    expect(dialog.getByText(/No recipes yet/)).toBeTruthy();
    expect(dialog.getByRole('link', { name: 'Add recipe' }).getAttribute('href')).toBe(
      '/recipes/new',
    );
  });
});

const openActions = () => {
  click(`More actions for ${range}`);
  return within(screen.getByRole('dialog', { name: range }));
};

const confirmDeletion = async () => {
  const router = await openMenu();
  fireEvent.click(openActions().getByRole('button', { name: 'Delete' }));
  const dialog = within(screen.getByRole('alertdialog'));
  expect(
    dialog.getByText('Its shopping list is deleted too, for everyone in the household.'),
  ).toBeTruthy();
  fireEvent.click(dialog.getByRole('button', { name: 'Delete' }));
  return router;
};

describe('deleting a menu', () => {
  // The live update about the deletion can arrive before the answer to it.
  it('returns to the list, without saying that the menu is missing on the way', async () => {
    const answer = Promise.withResolvers<Response>();
    menuServer.answerWrite = () => answer.promise;
    const router = await confirmDeletion();
    menuServer.menus = [];

    await refresh();

    expect(screen.queryByText('Menu not found')).toBeNull();
    expect(screen.getByRole('heading', { name: range })).toBeTruthy();
    await act(async () => {
      answer.resolve(new Response(null, { status: 204 }));
    });
    expect(await screen.findByText(/No menus yet/)).toBeTruthy();
    expect(router.state.location.pathname).toBe('/menus');
    expect(router.state.historyAction).toBe('REPLACE');
    expect(menuServer.writes).toEqual([
      { request: `DELETE /api/menus/${christmas.id}`, body: undefined },
    ]);
  });

  it('keeps the menu and says so when it fails', async () => {
    await confirmDeletion();

    expect((await screen.findByRole('alert')).textContent).toContain('Not deleted');
    expect(screen.getByRole('heading', { name: range })).toBeTruthy();
  });
});

const editDates = async () => {
  const router = await openMenu();
  fireEvent.click(openActions().getByRole('link', { name: 'Change dates' }));
  await screen.findByLabelText('Start date');
  return router;
};

describe('changing the dates of a menu', () => {
  it('starts with the dates, saves them and returns to the menu', async () => {
    const router = await editDates();
    expect(screen.getByLabelText<HTMLInputElement>('Start date').value).toBe(christmas.startDate);
    expect(screen.getByLabelText<HTMLInputElement>('End date').value).toBe(christmas.endDate);
    expect(screen.getByText(/move to “Any day”/)).toBeTruthy();
    menuServer.answerWrite = () => {
      menuServer.menus = [{ ...christmas, endDate: '2026-12-26' }];
      return json(200, menuServer.menus[0]);
    };
    fill('End date', '2026-12-26');

    click('Save');

    expect(await screen.findByRole('heading', { name: '24 Dec 2026 – 26 Dec 2026' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/menus/${christmas.id}`);
    expect(router.state.historyAction).toBe('POP');
    expect(menuServer.writes).toEqual([
      {
        request: `PUT /api/menus/${christmas.id}`,
        body: { startDate: christmas.startDate, endDate: '2026-12-26' },
      },
    ]);
  });

  it('keeps the input when saving fails', async () => {
    await editDates();
    fill('End date', '2026-12-26');

    click('Save');

    expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
    expect(screen.getByLabelText<HTMLInputElement>('End date').value).toBe('2026-12-26');
  });

  it('says that the menu was deleted, and keeps the input', async () => {
    await editDates();
    fill('End date', '2026-12-26');
    menuServer.answerWrite = () => {
      menuServer.menus = [];
      return apiError(404, 'NOT_FOUND');
    };

    click('Save');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Not saved. This menu was deleted.',
    );
    await settle();
    expect(screen.getByLabelText<HTMLInputElement>('End date').value).toBe('2026-12-26');
  });

  it('says when the menu does not exist', async () => {
    await renderAt(`/menus/${christmas.id}/edit`);

    expect((await screen.findByRole('alert')).textContent).toBe('This menu does not exist.');
    expect(screen.getByRole('heading', { name: 'Menu not found' })).toBeTruthy();
  });
});
