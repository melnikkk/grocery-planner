import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Eater, MenuOverview, Recipe } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { SessionContext } from '@/auth/session-context';
import { queryKeys } from '@/shared/api/query-keys';
import { apiError, json } from '@/test-support/api-responses';
import { emptyOverview } from '@/test-support/menu-server';
import { product } from '@/test-support/products';
import { eater, restrictionTo } from '@/test-support/restrictions';
import { session } from '@/test-support/session';
import { RecipePage } from '../recipe-page';

const peanuts = product(1, 'Peanuts');
const pizza: Recipe = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Pizza',
  portions: 4,
  sourceUrl: null,
  note: null,
  ingredients: [{ product: peanuts, quantity: null }],
};

const menu = (id: string, startDate: string, endDate: string, ended: boolean): MenuOverview => ({
  id,
  startDate,
  endDate,
  ended,
  current: false,
  ...emptyOverview,
});

const summer = menu('22222222-2222-4222-8222-222222222222', '2030-07-01', '2030-07-07', false);
const spring = menu('33333333-3333-4333-8333-333333333333', '2030-04-01', '2030-04-07', false);
const past = menu('44444444-4444-4444-8444-444444444444', '2020-01-01', '2020-01-07', true);
const addedDish = {
  id: '55555555-5555-4555-8555-555555555555',
  recipe: { id: pizza.id, name: pizza.name, deleted: false, productIds: [peanuts.id] },
  portions: 4,
  day: null,
};

let menus: Array<MenuOverview> = [];
let eaters: Array<Eater> = [];
let writes: Array<{ request: string; body: unknown }> = [];
let answerWrite: () => Response;
let client: ReturnType<typeof createQueryClient>;

beforeEach(() => {
  menus = [summer, past, spring];
  eaters = [];
  writes = [];
  answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method !== 'GET') {
      writes.push({
        request: `${init.method} ${path}`,
        body: init.body ? JSON.parse(await new Response(init.body).text()) : undefined,
      });
      return answerWrite();
    }
    if (path === '/api/people') {
      return json(200, eaters);
    }
    return json(200, path === '/api/menus' ? menus : pizza);
  });
});

const openSheet = async () => {
  const router = createMemoryRouter([{ path: '/recipes/:id', element: <RecipePage /> }], {
    initialEntries: [`/recipes/${pizza.id}`],
  });
  client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <SessionContext value={session}>
        <RouterProvider router={router} />
      </SessionContext>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Add to a menu' }));
  const sheet = within(screen.getByRole('dialog', { name: 'Add Pizza to a menu' }));
  await waitFor(() => expect(sheet.queryByText(/^Loading/)).toBeNull());
  return sheet;
};

type Sheet = Awaited<ReturnType<typeof openSheet>>;

const menuSelect = (sheet: Sheet) => sheet.getByLabelText<HTMLSelectElement>('Menu');

const statusOf = (sheet: Sheet): string => {
  const id = menuSelect(sheet).getAttribute('aria-describedby') ?? '';
  return document.getElementById(id)?.textContent ?? '';
};

const chosenDay = (sheet: Sheet): string =>
  sheet.getAllByRole<HTMLInputElement>('radio').find((radio) => radio.checked)?.parentElement
    ?.textContent ?? '';

const shownPortions = (sheet: Sheet): string =>
  within(sheet.getByRole('group', { name: 'Portions' })).getByRole('status').textContent;

const click = (sheet: Sheet, role: 'button' | 'radio', name: string | RegExp): void => {
  fireEvent.click(sheet.getByRole(role, { name }));
};

const choose = (sheet: Sheet, menuId: string): void => {
  fireEvent.change(menuSelect(sheet), { target: { value: menuId } });
};

// What a live update does.
const refresh = (): Promise<void> =>
  act(async () => {
    await client.invalidateQueries({ queryKey: queryKeys.topic('menus') });
    await new Promise((resolve) => setTimeout(resolve));
  });

describe('adding a recipe to a menu', () => {
  it('warns about an allergy to one of its products first', async () => {
    eaters = [eater(1, 'Ana', [restrictionTo(peanuts, 'allergy')])];

    const sheet = await openSheet();

    expect(sheet.getByText('Ana: allergy to Peanuts')).toBeTruthy();
    expect(sheet.getByRole<HTMLButtonElement>('button', { name: 'Add to menu' }).disabled).toBe(
      false,
    );
  });

  it('offers the menus that have not ended, in the order of the list', async () => {
    const sheet = await openSheet();

    expect(Array.from(menuSelect(sheet).options, (option) => option.value)).toEqual([
      summer.id,
      spring.id,
    ]);
  });

  it('starts with the coming menu that starts first, the portions and any day', async () => {
    const sheet = await openSheet();

    expect(menuSelect(sheet).value).toBe(spring.id);
    expect(shownPortions(sheet)).toBe('4');
    expect(chosenDay(sheet)).toBe('Any day');
    expect(statusOf(sheet)).toBe('No dishes yet');
  });

  it('starts with the current menu, the first in the list when several are', async () => {
    menus = [
      summer,
      { ...spring, current: true, dishNames: ['Soup', 'Soup'] },
      { ...menu(past.id, '2030-03-01', '2030-04-30', false), current: true },
    ];

    const sheet = await openSheet();

    expect(menuSelect(sheet).value).toBe(spring.id);
    expect(statusOf(sheet)).toBe('On now, 2 dishes');
  });

  it.each([
    [false, [], 'No dishes yet'],
    [false, ['Soup'], '1 dish'],
    [true, [], 'On now, no dishes yet'],
    [true, ['Soup'], 'On now, 1 dish'],
  ])('describes the menu, current %s with dishes %j', async (current, dishNames, text) => {
    menus = [{ ...spring, current, dishNames }];

    const sheet = await openSheet();

    expect(statusOf(sheet)).toBe(text);
  });

  it('goes back to any day when another menu is chosen', async () => {
    const sheet = await openSheet();
    click(sheet, 'radio', /2 Apr/);

    choose(sheet, summer.id);
    choose(sheet, spring.id);

    expect(chosenDay(sheet)).toBe('Any day');
  });

  it('takes one tap, says where the dish went and focuses Done', async () => {
    answerWrite = () => json(201, addedDish);
    const sheet = await openSheet();

    click(sheet, 'button', 'Add to menu');

    const done = await sheet.findByRole('button', { name: 'Done' });
    expect(document.activeElement).toBe(done);
    expect(sheet.getByText(/^Added to/).textContent).toMatch(/^Added to 1 Apr.* 2030\.$/);
    expect(sheet.getByRole('link', { name: 'Open menu' }).getAttribute('href')).toBe(
      `/menus/${spring.id}`,
    );
    expect(writes).toEqual([
      {
        request: `POST /api/menus/${spring.id}/dishes`,
        body: { recipeId: pizza.id, portions: 4, day: null },
      },
    ]);

    fireEvent.click(done);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add to a menu' }));
  });

  it('sends the chosen menu, portions and day', async () => {
    answerWrite = () => json(201, addedDish);
    const sheet = await openSheet();

    choose(sheet, summer.id);
    click(sheet, 'button', 'More portions');
    click(sheet, 'radio', /3 Jul/);
    click(sheet, 'button', 'Add to menu');

    await sheet.findByRole('button', { name: 'Done' });
    expect(writes).toEqual([
      {
        request: `POST /api/menus/${summer.id}/dishes`,
        body: { recipeId: pizza.id, portions: 5, day: '2030-07-03' },
      },
    ]);
  });

  it('counts a day that has left the menu as any day', async () => {
    const sheet = await openSheet();
    click(sheet, 'radio', /2 Apr/);
    menus = [summer, { ...spring, startDate: '2030-04-03' }];

    await refresh();

    expect(menuSelect(sheet).value).toBe(spring.id);
    expect(chosenDay(sheet)).toBe('Any day');
  });

  it.each([
    ['is deleted', []],
    ['has ended', [{ ...summer, ended: true }]],
  ])('falls back to another menu when the chosen one %s', async (_case, left) => {
    const sheet = await openSheet();
    choose(sheet, summer.id);
    click(sheet, 'radio', /3 Jul/);
    menus = [...left, spring];

    await refresh();

    expect(menuSelect(sheet).value).toBe(spring.id);
    expect(chosenDay(sheet)).toBe('Any day');
  });

  it.each([
    [500, 'INTERNAL_ERROR', 'Not saved. Check your connection and try again.'],
    [404, 'NOT_FOUND', 'Not saved. This menu was deleted.'],
    [422, 'RECIPE_NOT_FOUND', 'Not saved. This recipe was deleted.'],
  ])('stays with an alert after %i %s', async (status, code, message) => {
    answerWrite = () => apiError(status, code);
    const sheet = await openSheet();

    click(sheet, 'button', 'Add to menu');

    const alert = await sheet.findByRole('alert');
    expect(alert.textContent).toBe(message);
    expect(document.activeElement).toBe(alert);
    expect(sheet.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('offers to add a menu when none is current or coming', async () => {
    menus = [past];

    const sheet = await openSheet();

    expect(sheet.getByText('No current or coming menus. Add one first.')).toBeTruthy();
    expect(sheet.getByRole('link', { name: 'Add menu' }).getAttribute('href')).toBe('/menus/new');
    expect(sheet.queryByRole('button', { name: 'Add to menu' })).toBeNull();
    expect(sheet.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });
});
