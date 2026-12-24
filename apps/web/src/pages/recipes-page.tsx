import { usePageTitle } from '@/shared/hooks/use-page-title';

export const RecipesPage = () => {
  usePageTitle('Recipes');
  return (
    <main className="mx-auto max-w-xl space-y-2 p-6">
      <h1 className="text-2xl font-semibold">Recipes</h1>
      <p className="text-muted-foreground">Your recipes will appear here.</p>
    </main>
  );
};
