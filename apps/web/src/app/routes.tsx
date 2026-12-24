import { Navigate, type RouteObject } from 'react-router';
import { HouseholdPage } from '@/pages/household-page';
import { MenusPage } from '@/pages/menus-page';
import { ProductsPage } from '@/pages/products-page';
import { RecipesPage } from '@/pages/recipes-page';
import { ErrorFallback } from './error-fallback';
import { Layout } from './layout';
import { NotFoundPage } from './not-found-page';

export const routes: Array<RouteObject> = [
  {
    element: <Layout />,
    errorElement: <ErrorFallback />,
    children: [
      { path: '/', element: <Navigate to="/household" replace /> },
      { path: '/menus', element: <MenusPage /> },
      { path: '/recipes', element: <RecipesPage /> },
      { path: '/household', element: <HouseholdPage /> },
      { path: '/household/products', element: <ProductsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
