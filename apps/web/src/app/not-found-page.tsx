import { Link } from 'react-router';
import { usePageTitle } from '@/shared/hooks/use-page-title';

export const NotFoundPage = () => {
  usePageTitle('Page not found');
  return (
    <main className="mx-auto max-w-xl space-y-3 p-6">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted-foreground">There is nothing at this address.</p>
      <Link to="/menus" className="inline-block min-h-11 py-2.5 underline">
        Go to Menus
      </Link>
    </main>
  );
};
