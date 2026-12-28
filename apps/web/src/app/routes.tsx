import type { RouteObject } from 'react-router';
import { AtHomePage } from '@/pages/at-home-page';
import { CopyMenuPage } from '@/pages/copy-menu-page';
import { EditMenuPage } from '@/pages/edit-menu-page';
import { EditRecipePage } from '@/pages/edit-recipe-page';
import { HouseholdPage } from '@/pages/household-page';
import { MenuPage } from '@/pages/menu-page';
import { MenusPage } from '@/pages/menus-page';
import { NewMenuPage } from '@/pages/new-menu-page';
import { NewRecipePage } from '@/pages/new-recipe-page';
import { ProductsPage } from '@/pages/products-page';
import { RecipePage } from '@/pages/recipe-page';
import { RecipesPage } from '@/pages/recipes-page';
import { RestrictionsPage } from '@/pages/restrictions-page';
import { ShoppingListPage } from '@/pages/shopping-list-page';
import { ShoppingPage } from '@/pages/shopping-page';
import { StartPage } from '@/pages/start-page';
import { StoresPage } from '@/pages/stores-page';
import { ErrorFallback } from './error-fallback';
import { Layout } from './layout';
import { NotFoundPage } from './not-found-page';

export const routes: Array<RouteObject> = [
  {
    element: <Layout />,
    errorElement: <ErrorFallback />,
    children: [
      { path: '/', element: <StartPage /> },
      { path: '/menus', element: <MenusPage /> },
      { path: '/menus/new', element: <NewMenuPage /> },
      { path: '/menus/:id', element: <MenuPage /> },
      { path: '/menus/:id/edit', element: <EditMenuPage /> },
      { path: '/menus/:id/copy', element: <CopyMenuPage /> },
      { path: '/shopping', element: <ShoppingPage /> },
      { path: '/shopping/:id', element: <ShoppingListPage /> },
      { path: '/shopping/:id/at-home', element: <AtHomePage /> },
      { path: '/recipes', element: <RecipesPage /> },
      { path: '/recipes/new', element: <NewRecipePage /> },
      { path: '/recipes/:id', element: <RecipePage /> },
      { path: '/recipes/:id/edit', element: <EditRecipePage /> },
      { path: '/household', element: <HouseholdPage /> },
      { path: '/household/restrictions', element: <RestrictionsPage /> },
      { path: '/products', element: <ProductsPage /> },
      { path: '/products/stores', element: <StoresPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
