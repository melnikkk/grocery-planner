import { Navigate, type RouteObject } from 'react-router';
import { HouseholdPage } from '../features/household/household-page';
import { MenusPage } from '../features/menus/menus-page';
import { RecipesPage } from '../features/recipes/recipes-page';
import { ErrorFallback } from './error-fallback';
import { Layout } from './layout';
import { NotFoundPage } from './not-found-page';

export const routes: Array<RouteObject> = [
  {
    element: <Layout />,
    errorElement: <ErrorFallback />,
    children: [
      { path: '/', element: <Navigate to="/menus" replace /> },
      { path: '/menus', element: <MenusPage /> },
      { path: '/recipes', element: <RecipesPage /> },
      { path: '/household', element: <HouseholdPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
