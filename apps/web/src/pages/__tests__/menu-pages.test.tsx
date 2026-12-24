import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Menu, MenuDish, RecipeSummary } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { queryKeys } from '@/shared/api/query-keys';
import { apiError, json } from '@/test-support/api-responses';
import { MenuPage } from '../menu-page';
import { MenusPage } from '../menus-page';
import { NewMenuPage } from '../new-menu-page';

const pizza: RecipeSummary = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Pizza',
  portions: 4,
};
const soup: RecipeSummary = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Soup',
  portions: 2,
};

const pizzaDish: MenuDish = {
  id: '33333333-3333-4333-8333-333333333333',
  recipe: { id: pizza.id, name: pizza.name },
  portions: 4,
};
const soupDish: MenuDish = {
  id: '44444444-4444-4444-8444-444444444444',
  recipe: { id: soup.id, name: soup.name },
  portions: 2,
};

const christmas: Menu = {
  id: '55555555-5555-4555-8555-555555555555',
  startDate: '2026-12-24',
  endDate: '2027-01-03',
  dishes: [pizzaDish, soupDish],
};
const range = '24 Dec 2026 – 3 Jan 2027';

let menus: Array<Menu> = [];
let recipes: Array<RecipeSummary> = [];
let writes: Array<{ request: string; body: unknown }> = [];
let answerWrite: (path: string) => Response | Promise<Response>;
let client: ReturnType<typeof createQueryClient>;

beforeEach(() => {
  menus = [];
  recipes = [pizza, soup];
  writes = [];
  answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method !== 'GET') {
      writes.push({
        request: `${init.method} ${path}`,
        body: init.body ? JSON.parse(await new Response(init.body).text()) : undefined,
      });
      return answerWrite(path);
    }
    if (path === '/api/recipes') {
      return json(200, recipes);
    }
    if (path === '/api/menus') {
      return json(
        200,
        menus.map(({ id, startDate, endDate }) => ({ id, startDate, endDate })),
      );
    }
    const found = menus.find((menu) => path === `/api/menus/${menu.id}`);
    return found === undefined ? apiError(404, 'NOT_FOUND') : json(200, found);
  });
});

const renderAt = async (path: string) => {
  const router = createMemoryRouter(
    [
      { path: '/menus', element: <MenusPage /> },
      { path: '/menus/new', element: <NewMenuPage /> },
      { path: '/menus/:id', element: <MenuPage /> },
    ],
    { initialEntries: [path] },
  );
  client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  await waitFor(() => expect(screen.queryByText(/^Loading/)).toBeNull());
  return router;
};

const openMenu = async (menu: Menu = christmas) => {
  menus = [menu];
  return renderAt(`/menus/${menu.id}`);
};

const click = (name: string | RegExp): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const fill = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const portionsOf = (name: string): HTMLInputElement =>
  screen.getByRole<HTMLInputElement>('textbox', { name: `Portions of ${name}` });

const type = (name: string, value: string): void => {
  fireEvent.change(portionsOf(name), { target: { value } });
};

const leave = (name: string): void => {
  fireEvent.blur(portionsOf(name));
};

const pressEnter = (name: string): void => {
  fireEvent.keyDown(portionsOf(name), { key: 'Enter' });
};

// React Query tells the components in a later task.
const settle = (): Promise<void> => act(() => new Promise<void>((resolve) => setTimeout(resolve)));

// What a live update, or a change made by someone else, does.
const refresh = async (): Promise<void> => {
  await act(() => client.invalidateQueries({ queryKey: queryKeys.topic('menus') }));
  await settle();
};

const withDishes = (dishes: Array<MenuDish>): void => {
  menus = [{ ...christmas, dishes }];
};

const changeRequest = (dish: MenuDish, portions: number) => ({
  request: `PATCH /api/menus/${christmas.id}/dishes/${dish.id}`,
  body: { portions },
});

const savePortions = (dish: MenuDish, portions: number) => () => {
  withDishes([{ ...dish, portions }, soupDish]);
  return json(200, { ...dish, portions });
};

const openAddDish = async () => {
  click('Add dish');
  const dialog = within(screen.getByRole('dialog'));
  await waitFor(() => expect(dialog.queryByText(/^Loading/)).toBeNull());
  return dialog;
};

describe('the menu list', () => {
  it('says what belongs there and offers to add one', async () => {
    await renderAt('/menus');

    expect(screen.getByText(/No menus yet/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Add menu' }).getAttribute('href')).toBe('/menus/new');
  });

  it('links to each menu by its dates, in the order of the server', async () => {
    const oneDay = { ...christmas, id: pizza.id, startDate: '2026-09-01', endDate: '2026-09-01' };
    menus = [christmas, oneDay];

    await renderAt('/menus');

    const links = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(links).toEqual([range, expect.stringMatching(/^1 Sept? 2026$/)]);
    expect(screen.getByRole('link', { name: range }).getAttribute('href')).toBe(
      `/menus/${christmas.id}`,
    );
  });
});

describe('creating a menu', () => {
  it('starts blank, saves and replaces the form with the menu', async () => {
    answerWrite = () => {
      menus = [{ ...christmas, dishes: [] }];
      return json(201, menus[0]);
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
    expect(writes).toEqual([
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
    expect(writes).toEqual([]);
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
    expect(screen.getAllByRole('group').map((group) => group.textContent)).toEqual([
      expect.stringContaining('Pizza'),
      expect.stringContaining('Soup'),
    ]);
    expect([portionsOf('Pizza').value, portionsOf('Soup').value]).toEqual(['4', '2']);
    expect(screen.getByRole('link', { name: 'Back to menus' }).getAttribute('href')).toBe('/menus');
  });

  it('says when it does not exist', async () => {
    await renderAt(`/menus/${christmas.id}`);

    expect((await screen.findByRole('alert')).textContent).toBe('This menu does not exist.');
    expect(screen.getByRole('heading', { name: 'Menu not found' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delete menu' })).toBeNull();
  });
});

describe('adding a dish', () => {
  it('takes one tap, also for a recipe that the menu already has', async () => {
    await openMenu({ ...christmas, dishes: [pizzaDish] });
    const again = { ...pizzaDish, id: soupDish.id };
    answerWrite = () => {
      withDishes([pizzaDish, again]);
      return json(201, again);
    };
    const dialog = await openAddDish();

    fireEvent.click(dialog.getByRole('button', { name: 'Pizza' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getAllByRole('group')).toHaveLength(2);
    expect(writes).toEqual([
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
    answerWrite = () => {
      recipes = [soup];
      return apiError(409, 'RECIPE_NOT_FOUND');
    };
    const dialog = await openAddDish();

    fireEvent.click(dialog.getByRole('button', { name: 'Pizza' }));

    expect((await dialog.findByRole('alert')).textContent).toBe(
      'Not saved. This recipe was deleted.',
    );
    await waitFor(() => expect(dialog.queryByRole('button', { name: 'Pizza' })).toBeNull());
  });

  it('offers to add a recipe when there is none', async () => {
    recipes = [];
    await openMenu();

    const dialog = await openAddDish();

    expect(dialog.getByText(/No recipes yet/)).toBeTruthy();
    expect(dialog.getByRole('link', { name: 'Add recipe' }).getAttribute('href')).toBe(
      '/recipes/new',
    );
  });
});

describe('changing portions', () => {
  it.each([
    ['leaving the field', leave],
    ['pressing Enter', pressEnter],
  ])('saves once on %s and shows the number at once', async (_name, commit) => {
    await openMenu();
    const answer = Promise.withResolvers<Response>();
    answerWrite = () => answer.promise;
    type('Pizza', '6');
    expect(writes).toEqual([]);

    commit('Pizza');
    leave('Pizza');
    await settle();

    expect(portionsOf('Pizza').value).toBe('6');
    expect(writes).toEqual([changeRequest(pizzaDish, 6)]);
    await act(async () => {
      answer.resolve(savePortions(pizzaDish, 6)());
    });
    await settle();
    expect(portionsOf('Pizza').value).toBe('6');
    expect(screen.queryByText('Not saved')).toBeNull();
  });

  it('saves nothing when the number did not change', async () => {
    await openMenu();
    type('Pizza', '4');

    leave('Pizza');
    await settle();

    expect(writes).toEqual([]);
  });

  it.each(['', '0', '1.5', 'many'])('explains "%s" and saves nothing', async (value) => {
    await openMenu();
    type('Pizza', value);

    leave('Pizza');

    expect(screen.getByRole('alert').textContent).toBe('Enter a whole number, 1 or more');
    expect(portionsOf('Pizza').getAttribute('aria-invalid')).toBe('true');
    expect(portionsOf('Pizza').value).toBe(value);
    await refresh();
    expect(portionsOf('Pizza').value).toBe(value);
    expect(writes).toEqual([]);
  });

  it('keeps the typed number when saving fails, and tries again with it', async () => {
    await openMenu();
    type('Pizza', '6');
    leave('Pizza');

    expect((await screen.findByRole('alert')).textContent).toBe('Not saved');
    expect(portionsOf('Pizza').value).toBe('6');
    expect(portionsOf('Soup').value).toBe('2');

    answerWrite = savePortions(pizzaDish, 6);
    click('Try again to save the portions of Pizza');

    await waitFor(() => expect(screen.queryByText('Not saved')).toBeNull());
    await settle();
    expect(portionsOf('Pizza').value).toBe('6');
    expect(writes).toEqual([changeRequest(pizzaDish, 6), changeRequest(pizzaDish, 6)]);
  });

  it('drops the failure when the refetch shows that the number was saved', async () => {
    await openMenu();
    answerWrite = () => {
      withDishes([{ ...pizzaDish, portions: 6 }, soupDish]);
      return Promise.reject(new TypeError('offline'));
    };
    type('Pizza', '6');

    leave('Pizza');
    await settle();
    await settle();

    expect(portionsOf('Pizza').value).toBe('6');
    expect(screen.queryByText('Not saved')).toBeNull();
  });

  it('sends the changes of one dish one after another', async () => {
    await openMenu();
    const first = Promise.withResolvers<Response>();
    answerWrite = () => first.promise;
    type('Pizza', '6');
    leave('Pizza');
    type('Pizza', '8');
    leave('Pizza');
    await settle();

    expect(portionsOf('Pizza').value).toBe('8');
    expect(writes).toEqual([changeRequest(pizzaDish, 6)]);
    answerWrite = savePortions(pizzaDish, 8);
    await act(async () => {
      first.resolve(json(200, { ...pizzaDish, portions: 6 }));
    });

    await waitFor(() =>
      expect(writes).toEqual([changeRequest(pizzaDish, 6), changeRequest(pizzaDish, 8)]),
    );
    await settle();
    expect(portionsOf('Pizza').value).toBe('8');
  });

  it('takes a live update in a field that is not edited, and not in one that is', async () => {
    await openMenu();
    type('Pizza', '1');
    withDishes([
      { ...pizzaDish, portions: 9 },
      { ...soupDish, portions: 7 },
    ]);

    await refresh();

    expect([portionsOf('Pizza').value, portionsOf('Soup').value]).toEqual(['1', '7']);
    answerWrite = savePortions(pizzaDish, 1);
    leave('Pizza');
    await waitFor(() => expect(writes).toEqual([changeRequest(pizzaDish, 1)]));
  });
});

describe('removing a dish', () => {
  it('needs no confirmation and keeps the focus on the page', async () => {
    await openMenu();
    answerWrite = () => {
      withDishes([soupDish]);
      return new Response(null, { status: 204 });
    };

    click('Remove Pizza');

    await waitFor(() => expect(screen.queryByRole('group', { name: 'Pizza' })).toBeNull());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add dish' }));
    expect(writes).toEqual([
      { request: `DELETE /api/menus/${christmas.id}/dishes/${pizzaDish.id}`, body: undefined },
    ]);
  });

  it('keeps the dish and says so when it fails', async () => {
    await openMenu();

    click('Remove Pizza');

    expect((await screen.findByRole('alert')).textContent).toContain('Not removed');
    expect(screen.getByRole('group', { name: 'Pizza' })).toBeTruthy();
  });
});

const confirmDeletion = async () => {
  const router = await openMenu();
  click('Delete menu');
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
    answerWrite = () => answer.promise;
    const router = await confirmDeletion();
    menus = [];

    await refresh();

    expect(screen.queryByText('Menu not found')).toBeNull();
    expect(screen.getByRole('heading', { name: range })).toBeTruthy();
    await act(async () => {
      answer.resolve(new Response(null, { status: 204 }));
    });
    expect(await screen.findByText(/No menus yet/)).toBeTruthy();
    expect(router.state.location.pathname).toBe('/menus');
    expect(router.state.historyAction).toBe('REPLACE');
    expect(writes).toEqual([{ request: `DELETE /api/menus/${christmas.id}`, body: undefined }]);
  });

  it('keeps the menu and says so when it fails', async () => {
    await confirmDeletion();

    expect((await screen.findByRole('alert')).textContent).toContain('Not deleted');
    expect(screen.getByRole('heading', { name: range })).toBeTruthy();
  });
});
