import { Link, useNavigate, useParams } from 'react-router';
import { RecipeActions } from '@/features/recipes/components/recipe-actions';
import { RecipeDetails } from '@/features/recipes/components/recipe-details';
import { useDeleteRecipe, useRecipe } from '@/features/recipes/queries';
import { isMissingRecord } from '@/shared/api/missing-record';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { QueryContent } from '@/shared/ui/query-content';

export const RecipePage = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const recipe = useRecipe(id);
  const deletion = useDeleteRecipe();
  // While this member deletes it, refetches report it missing before the page is left.
  const deleting = deletion.isPending || deletion.isSuccess;
  const missing = !deleting && isMissingRecord(recipe.error);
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
          {(loaded) => (
            <>
              <RecipeDetails recipe={loaded} />
              <RecipeActions
                recipe={loaded}
                remove={() => deletion.mutateAsync(loaded.id)}
                onRemoved={() => {
                  void navigate('/recipes', { replace: true });
                }}
              />
            </>
          )}
        </QueryContent>
      )}
    </main>
  );
};
