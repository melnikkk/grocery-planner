import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { LiveUpdates } from '@/shared/api/live-updates';
import { SessionGate } from '@/auth/session-gate';
import { ErrorBoundary } from './error-boundary';
import { createQueryClient } from './query-client';
import { routes } from './routes';
import { ThemeProvider } from './theme-provider';

const queryClient = createQueryClient();
const router = createBrowserRouter(routes);

export const App = () => (
  <ThemeProvider>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SessionGate>
          <LiveUpdates />
          <RouterProvider router={router} />
        </SessionGate>
      </QueryClientProvider>
    </ErrorBoundary>
  </ThemeProvider>
);
