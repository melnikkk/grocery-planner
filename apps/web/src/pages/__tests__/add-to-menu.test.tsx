import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuOverview, Recipe } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { SessionContext } from '@/auth/session-context';
import { apiError, json } from '@/test-support/api-responses';
import { emptyOverview } from '@/test-support/menu-server';
import { session } from '@/test-support/session';
import { RecipePage } from '../recipe-page';

const pizza: Recipe = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Pizza',
  portions: 4,
  sourceUrl: null,
  note: null,
  ingredients: [],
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
const summerRange = /^1 Jul\w* 2030 – 7 Jul\w* 2030$/;

let menus: Array<MenuOverview> = [];
let writes: Array<{ request: string; body: unknown }> = [];
let answerWrite: () => Response;

beforeEach(() => {
  menus = [summer, past, spring];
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
    return json(200, path === '/api/menus' ? menus : pizza);
  });
});

const openSheet = async () => {
  const router = createMemoryRouter([{ path: '/recipes/:id', element: <RecipePage /> }], {
    initialEntries: [`/recipes/${pizza.id}`],
  });
  render(
    <QueryClientProvider client={createQueryClient()}>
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

describe('adding a recipe to a menu', () => {
  it('lists the menus that have not ended, in the order of the list', async () => {
    const sheet = await openSheet();

    expect(sheet.getAllByRole('button').map((button) => button.textContent)).toEqual([
      expect.stringMatching(summerRange),
      expect.stringMatching(/Apr/),
      'Cancel',
    ]);
  });

  it('takes one tap, says where the dish went and focuses Done', async () => {
    answerWrite = () =>
      json(201, {
        id: '55555555-5555-4555-8555-555555555555',
        recipe: { id: pizza.id, name: pizza.name, deleted: false },
        portions: 4,
        day: null,
      });
    const sheet = await openSheet();

    fireEvent.click(sheet.getByRole('button', { name: summerRange }));

    const done = await sheet.findByRole('button', { name: 'Done' });
    expect(document.activeElement).toBe(done);
    expect(sheet.getByRole('status').textContent).toMatch(/^Added to 1 Jul.* 2030\.$/);
    expect(sheet.getByRole('link', { name: 'Open menu' }).getAttribute('href')).toBe(
      `/menus/${summer.id}`,
    );
    expect(writes).toEqual([
      { request: `POST /api/menus/${summer.id}/dishes`, body: { recipeId: pizza.id } },
    ]);

    fireEvent.click(done);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each([
    [500, 'INTERNAL_ERROR', 'Not saved. Check your connection and try again.'],
    [404, 'NOT_FOUND', 'Not saved. This menu was deleted.'],
    [422, 'RECIPE_NOT_FOUND', 'Not saved. This recipe was deleted.'],
  ])('stays with an alert after %i %s', async (status, code, message) => {
    answerWrite = () => apiError(status, code);
    const sheet = await openSheet();

    fireEvent.click(sheet.getByRole('button', { name: summerRange }));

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
    expect(sheet.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });
});
