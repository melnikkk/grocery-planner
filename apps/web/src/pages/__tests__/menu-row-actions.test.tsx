import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuOverview } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { SessionContext } from '@/auth/session-context';
import { apiError, json } from '@/test-support/api-responses';
import { emptyOverview } from '@/test-support/menu-server';
import { session } from '@/test-support/session';
import { MenusPage } from '../menus-page';

const christmas: MenuOverview = {
  id: '55555555-5555-4555-8555-555555555555',
  startDate: '2026-12-24',
  endDate: '2027-01-03',
  ended: false,
  current: false,
  ...emptyOverview,
};
const range = '24 Dec 2026 – 3 Jan 2027';
const rowName = new RegExp(`^${range}`);

let menus: Array<MenuOverview> = [];
let writes: Array<string> = [];
let answerWrite: () => Response;

beforeEach(() => {
  menus = [christmas];
  writes = [];
  answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method !== 'GET') {
      writes.push(`${init.method} ${path}`);
      return answerWrite();
    }
    return json(200, menus);
  });
});

const openActions = async () => {
  const router = createMemoryRouter([{ path: '/menus', element: <MenusPage /> }], {
    initialEntries: ['/menus'],
  });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <SessionContext value={session}>
        <RouterProvider router={router} />
      </SessionContext>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: `More actions for ${range}` }));
  return within(screen.getByRole('dialog', { name: range }));
};

const confirmDeletion = async () => {
  const sheet = await openActions();
  fireEvent.click(sheet.getByRole('button', { name: 'Delete' }));
  const title = `Delete the menu for ${range}?`;
  const warning = within(screen.getByRole('alertdialog', { name: title }));
  fireEvent.click(warning.getByRole('button', { name: 'Delete' }));
};

describe('the actions of a menu row', () => {
  it('offers its shopping list, its dates, copying and deleting it, in that order', async () => {
    const sheet = await openActions();

    const actions = sheet.getByText('Cancel').parentElement?.children ?? [];
    expect(Array.from(actions, (action) => action.textContent)).toEqual([
      'Open shopping list',
      'Change dates',
      'Copy menu',
      'Delete',
      'Cancel',
    ]);
    expect(sheet.getByRole('link', { name: 'Open shopping list' }).getAttribute('href')).toBe(
      `/shopping/${christmas.id}`,
    );
    expect(sheet.getByRole('link', { name: 'Change dates' }).getAttribute('href')).toBe(
      `/menus/${christmas.id}/edit`,
    );
    expect(sheet.getByRole('link', { name: 'Copy menu' }).getAttribute('href')).toBe(
      `/menus/${christmas.id}/copy`,
    );
  });

  it('closes on cancel', async () => {
    const sheet = await openActions();

    fireEvent.click(sheet.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('deletes after a confirmation and announces it', async () => {
    answerWrite = () => {
      menus = [];
      return new Response(null, { status: 204 });
    };

    await confirmDeletion();

    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(`The menu for ${range} was deleted`),
    );
    expect(screen.queryByRole('link', { name: rowName })).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(writes).toEqual([`DELETE /api/menus/${christmas.id}`]);
  });

  it('keeps the menu and says so when deleting fails', async () => {
    await confirmDeletion();

    expect((await screen.findByRole('alert')).textContent).toContain('Not deleted');
    expect(screen.getByRole('link', { name: rowName, hidden: true })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('');
  });
});
