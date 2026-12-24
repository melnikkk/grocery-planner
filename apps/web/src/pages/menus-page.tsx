import { usePageTitle } from '@/shared/hooks/use-page-title';

export const MenusPage = () => {
  usePageTitle('Menus');
  return (
    <main className="mx-auto max-w-xl space-y-2 p-6">
      <h1 className="text-2xl font-semibold">Menus</h1>
      <p className="text-muted-foreground">Your menus will appear here.</p>
    </main>
  );
};
