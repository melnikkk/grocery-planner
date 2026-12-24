import { Link } from 'react-router';
import { RecipeList } from '@/features/recipes/components/recipe-list';
import { useRecipes } from '@/features/recipes/queries';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { buttonVariants } from '@/shared/ui/button';
import { QueryContent } from '@/shared/ui/query-content';

export const RecipesPage = () => {
  usePageTitle('Recipes');
  const recipes = useRecipes();

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Recipes</h1>
      <Link to="/recipes/new" className={buttonVariants()}>
        Add recipe
      </Link>
      <QueryContent query={recipes} name="recipes">
        {(loaded) => <RecipeList recipes={loaded} />}
      </QueryContent>
    </main>
  );
};
