import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RecipeSummary } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { SessionContext } from '@/auth/session-context';
import { apiError, json } from '@/test-support/api-responses';
import { session } from '@/test-support/session';
import { RecipesPage } from '../recipes-page';

const pizza: RecipeSummary = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Pizza',
  portions: 4,
};

let recipes: Array<RecipeSummary> = [];
let writes: Array<string> = [];
let answerWrite: () => Response;

beforeEach(() => {
  recipes = [pizza];
  writes = [];
  answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method !== 'GET') {
      writes.push(`${init.method} ${path}`);
      return answerWrite();
    }
    return json(200, path === '/api/recipes' ? recipes : []);
  });
});

const openActions = async () => {
  const router = createMemoryRouter([{ path: '/recipes', element: <RecipesPage /> }], {
    initialEntries: ['/recipes'],
  });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <SessionContext value={session}>
        <RouterProvider router={router} />
      </SessionContext>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'More actions for Pizza' }));
  return within(screen.getByRole('dialog', { name: 'Pizza' }));
};

const confirmDeletion = async () => {
  const sheet = await openActions();
  fireEvent.click(sheet.getByRole('button', { name: 'Delete' }));
  const warning = within(screen.getByRole('alertdialog', { name: 'Delete Pizza?' }));
  fireEvent.click(warning.getByRole('button', { name: 'Delete' }));
};

describe('the actions of a recipe row', () => {
  it('offers to add it to a menu, edit and delete it, in that order', async () => {
    const sheet = await openActions();

    const actions = sheet.getByText('Cancel').parentElement?.children ?? [];
    expect(Array.from(actions, (action) => action.textContent)).toEqual([
      'Add to a menu',
      'Edit',
      'Delete',
      'Cancel',
    ]);
    expect(sheet.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe(
      `/recipes/${pizza.id}/edit`,
    );
  });

  it('closes on cancel', async () => {
    const sheet = await openActions();

    fireEvent.click(sheet.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('replaces the actions with the choice of a menu', async () => {
    const sheet = await openActions();

    fireEvent.click(sheet.getByRole('button', { name: 'Add to a menu' }));

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: 'Add Pizza to a menu' })).toBeTruthy();
  });

  it('deletes after a confirmation and announces it', async () => {
    answerWrite = () => {
      recipes = [];
      return new Response(null, { status: 204 });
    };

    await confirmDeletion();

    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Pizza was deleted'));
    expect(screen.queryByRole('link', { name: 'Pizza' })).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(writes).toEqual([`DELETE /api/recipes/${pizza.id}`]);
  });

  it('keeps the recipe and says so when deleting fails', async () => {
    await confirmDeletion();

    expect((await screen.findByRole('alert')).textContent).toContain('Not deleted');
    expect(screen.getByRole('link', { name: 'Pizza', hidden: true })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('');
  });
});
