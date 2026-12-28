import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Menu, Recipe } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { routes } from '@/app/routes';
import { SessionContext } from '@/auth/session-context';
import { apiError, json } from '@/test-support/api-responses';
import { settle } from '@/test-support/list-server';
import { christmas, emptyOverview } from '@/test-support/menu-server';
import { session } from '@/test-support/session';

const pizza: Recipe = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Pizza',
  portions: 4,
  sourceUrl: null,
  note: null,
  ingredients: [
    {
      product: {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Salt',
        unit: 'tsp',
      },
      quantity: null,
    },
  ],
};
const menu: Menu = { ...christmas, current: true, dishes: [] };

let answerSave: (record: Recipe | Menu) => Response | Promise<Response>;

beforeEach(() => {
  answerSave = (record) => json(200, record);
  const answers = new Map<string, unknown>([
    [
      '/api/recipes',
      [{ ...pizza, productIds: pizza.ingredients.map(({ product }) => product.id) }],
    ],
    ['/api/people', []],
    [`/api/recipes/${pizza.id}`, pizza],
    ['/api/menus', [{ ...menu, ...emptyOverview }]],
    [`/api/menus/${menu.id}`, menu],
  ]);
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method !== 'GET') {
      return answerSave(path.startsWith('/api/menus') ? menu : pizza);
    }
    return answers.has(path) ? json(200, answers.get(path)) : apiError(404, 'NOT_FOUND');
  });
});

const loaded = async (): Promise<void> => {
  await settle();
  await waitFor(() => expect(screen.queryByText(/^Loading/)).toBeNull());
};

const renderAt = async (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <SessionContext value={session}>
        <RouterProvider router={router} />
      </SessionContext>
    </QueryClientProvider>,
  );
  await loaded();
  return router;
};

const openSheet = (): void => {
  fireEvent.click(screen.getByRole('button', { name: /^More actions for / }));
};

const follow = async (name: string): Promise<void> => {
  fireEvent.click(screen.getByRole('link', { name }));
  await loaded();
};

const finish = async (name: 'Save' | 'Cancel'): Promise<void> => {
  fireEvent.click(await screen.findByRole('button', { name }));
  await loaded();
};

const edited = [
  { what: 'a recipe', list: '/recipes', item: `/recipes/${pizza.id}`, editLink: 'Edit' },
  {
    what: 'the dates of a menu',
    list: '/menus',
    item: `/menus/${menu.id}`,
    editLink: 'Change dates',
  },
];

// A list row and the item’s own page offer the same actions.
const openEditor = async (editLink: string): Promise<void> => {
  openSheet();
  await follow(editLink);
};

describe.each(edited)('after editing $what', ({ list, item, editLink }) => {
  describe.each(['Save', 'Cancel'] as const)('%s', (button) => {
    it('returns to the list it was opened from', async () => {
      const router = await renderAt(list);
      await openEditor(editLink);

      await finish(button);

      await waitFor(() => expect(router.state.location.pathname).toBe(list));
      expect(router.state.historyAction).toBe('POP');
    });

    it('returns to the page of the item it was opened from', async () => {
      const router = await renderAt(item);
      await openEditor(editLink);

      await finish(button);

      await waitFor(() => expect(router.state.location.pathname).toBe(item));
      expect(router.state.historyAction).toBe('POP');
    });

    it('replaces an edit page opened directly with the page of the item', async () => {
      const router = await renderAt(`${item}/edit`);

      await finish(button);

      await waitFor(() => expect(router.state.location.pathname).toBe(item));
      expect(router.state.historyAction).toBe('REPLACE');
    });
  });

  it('stays where the member went while it was being saved', async () => {
    const answer = Promise.withResolvers<void>();
    answerSave = async (record) => {
      await answer.promise;
      return json(200, record);
    };
    const router = await renderAt('/household');
    await act(() => router.navigate(list));
    await loaded();
    await openEditor(editLink);
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await finish('Cancel');

    await act(async () => {
      answer.resolve();
    });
    await settle();

    expect(router.state.location.pathname).toBe(list);
  });
});

it('returns to a menu that was opened through a redirect', async () => {
  const router = await renderAt('/');
  await waitFor(() => expect(router.state.location.pathname).toBe(`/menus/${menu.id}`));
  await loaded();
  openSheet();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('link', { name: 'Change dates' }));
  await loaded();

  await finish('Cancel');

  await waitFor(() => expect(router.state.location.pathname).toBe(`/menus/${menu.id}`));
});

it.each([
  { page: '/recipes/new', list: '/recipes' },
  { page: '/menus/new', list: '/menus' },
])('goes to $list on cancelling $page, wherever it was opened from', async ({ page, list }) => {
  const router = await renderAt('/household');
  await act(() => router.navigate(page));
  await loaded();

  await finish('Cancel');

  await waitFor(() => expect(router.state.location.pathname).toBe(list));
});
