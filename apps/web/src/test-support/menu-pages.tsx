import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { expect } from 'vitest';
import type { Menu } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { SessionContext } from '@/auth/session-context';
import { CopyMenuPage } from '@/pages/copy-menu-page';
import { EditMenuPage } from '@/pages/edit-menu-page';
import { MenuPage } from '@/pages/menu-page';
import { MenusPage } from '@/pages/menus-page';
import { NewMenuPage } from '@/pages/new-menu-page';
import { queryKeys } from '@/shared/api/query-keys';
import { settle } from './list-server';
import { christmas, menuServer } from './menu-server';
import { receiveEvent } from './receive-event';
import { session } from './session';

let client = createQueryClient();

export const renderAt = async (path: string) => {
  const router = createMemoryRouter(
    [
      { path: '/menus', element: <MenusPage /> },
      { path: '/menus/new', element: <NewMenuPage /> },
      { path: '/menus/:id', element: <MenuPage /> },
      { path: '/menus/:id/edit', element: <EditMenuPage /> },
      { path: '/menus/:id/copy', element: <CopyMenuPage /> },
    ],
    { initialEntries: [path] },
  );
  client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <SessionContext value={session}>
        <RouterProvider router={router} />
      </SessionContext>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  await waitFor(() => expect(screen.queryByText(/^Loading/)).toBeNull());
  return router;
};

export const openMenu = (menu: Menu = christmas) => {
  menuServer.menus = [menu];
  return renderAt(`/menus/${menu.id}`);
};

// What a live update, or a change made by someone else, does.
export const refresh = async (): Promise<void> => {
  await act(() => client.invalidateQueries({ queryKey: queryKeys.topic('menus') }));
  await settle();
};

// What the live event for a changed shopping list does.
export const announceListChange = async (menuId: string): Promise<void> => {
  await receiveEvent(client, { topic: 'list', menuId });
  await settle();
};

export const click = (name: string | RegExp): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};
