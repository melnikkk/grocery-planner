import { Link, useParams } from 'react-router';
import { RecipeDetails } from '@/features/recipes/components/recipe-details';
import { isMissingRecipe, useRecipe } from '@/features/recipes/queries';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { QueryContent } from '@/shared/ui/query-content';

export const RecipePage = () => {
  const { id = '' } = useParams();
  const recipe = useRecipe(id);
  const missing = recipe.data === undefined && isMissingRecipe(recipe.error);
  const title = missing ? 'Recipe not found' : (recipe.data?.name ?? 'Recipe');
  usePageTitle(title);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <Link
        to="/recipes"
        className="inline-flex min-h-11 items-center underline underline-offset-4"
      >
        Back to recipes
      </Link>
      <h1 className="text-2xl font-semibold break-words">{title}</h1>
      {missing ? (
        <p role="alert">This recipe does not exist.</p>
      ) : (
        <QueryContent query={recipe} name="recipe">
          {(loaded) => <RecipeDetails recipe={loaded} />}
        </QueryContent>
      )}
    </main>
  );
};
