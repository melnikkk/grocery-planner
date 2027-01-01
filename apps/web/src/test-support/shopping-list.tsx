import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { expect } from 'vitest';
import type { OneOffLine, Menu, ProductLine } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { SessionContext } from '@/auth/session-context';
import { AtHomePage } from '@/pages/at-home-page';
import { EditMenuPage } from '@/pages/edit-menu-page';
import { MenuPage } from '@/pages/menu-page';
import { ShoppingListPage } from '@/pages/shopping-list-page';
import { session } from './session';

export const menu: Menu = {
  id: '55555555-5555-4555-8555-555555555555',
  startDate: '2026-12-24',
  endDate: '2026-12-31',
  ended: false,
  current: false,
  dishes: [],
};

export const storeA: ProductLine['group'] = {
  kind: 'store',
  store: { id: '11111111-1111-4111-8111-111111111111', name: 'Store A' },
};

const lineId = (number: number): string => `22222222-2222-4222-8222-22222222222${number}`;

export const productLine = (
  number: number,
  name: string,
  need: Partial<ProductLine['need']>,
  overrides: Partial<ProductLine> = {},
): ProductLine => ({
  kind: 'product',
  id: lineId(number),
  productId: `44444444-4444-4444-8444-44444444444${number}`,
  name,
  isNeeded: true,
  extra: null,
  brandNote: null,
  pack: null,
  need: { g: null, ml: null, pcs: null, pack: null, ...need },
  customQuantity: null,
  status: 'open',
  group: storeA,
  movedFrom: null,
  ...overrides,
});

export const oneOffLine = (
  number: number,
  name: string,
  overrides: Partial<OneOffLine> = {},
): OneOffLine => ({
  kind: 'one_off',
  id: lineId(number),
  name,
  quantity: null,
  status: 'open',
  group: { kind: 'any' },
  movedFrom: null,
  ...overrides,
});

export const openShoppingList = async () => {
  const router = createMemoryRouter(
    [
      { path: '/menus/:id', element: <MenuPage /> },
      { path: '/menus/:id/edit', element: <EditMenuPage /> },
      { path: '/shopping/:id', element: <ShoppingListPage /> },
      { path: '/shopping/:id/at-home', element: <AtHomePage /> },
    ],
    { initialEntries: [`/shopping/${menu.id}`] },
  );
  const client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <SessionContext value={session}>
        <RouterProvider router={router} />
      </SessionContext>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  await waitFor(() => expect(screen.queryByText(/^Loading/)).toBeNull());
  return { router, client };
};

export const atHomeFold = (): HTMLElement =>
  screen.getByRole('button', { name: /^Already at home/ });

export const unfoldAtHome = (): void => {
  fireEvent.click(atHomeFold());
};

// The element that names a section holds its title alone.
export const titleOf = (region: HTMLElement): string | null | undefined =>
  document.getElementById(region.getAttribute('aria-labelledby') ?? '')?.textContent;

// The title of each section with the texts of its lines.
export const shownGroups = () =>
  screen.queryAllByRole('region').map((region) => [
    titleOf(region),
    within(region)
      // Also the lines of a folded section.
      .getAllByRole('listitem', { hidden: true })
      .map((item) =>
        // The details of a line are the only spans with spans in them.
        Array.from(
          item.querySelector('span:has(> span)')?.children ?? [],
          (child) => child.textContent,
        ),
      ),
  ]);
