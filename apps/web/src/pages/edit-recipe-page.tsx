import { useParams } from 'react-router';
import { RecipeForm } from '@/features/recipes/editing/recipe-form';
import { useUpdateRecipe } from '@/features/recipes/mutations';
import { useRecipeToEdit } from '@/features/recipes/queries';
import { toFormValues } from '@/features/recipes/editing/recipe-form-values';
import { isMissingRecord } from '@/shared/api/missing-record';
import { useGoBack } from '@/shared/hooks/use-go-back';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { ErrorMessage } from '@/shared/ui/error-message';
import { QueryContent } from '@/shared/ui/query-content';

export const EditRecipePage = () => {
  const { id = '' } = useParams();
  const goBack = useGoBack(`/recipes/${id}`);
  const recipe = useRecipeToEdit(id);
  const { mutateAsync } = useUpdateRecipe();
  // Once loaded, the form stays, so that typed changes survive when someone else deletes it.
  const missing = recipe.data === undefined && isMissingRecord(recipe.error);
  const title = missing ? 'Recipe not found' : 'Edit recipe';
  usePageTitle(title);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {missing ? (
        <ErrorMessage>This recipe does not exist.</ErrorMessage>
      ) : (
        <QueryContent query={recipe} name="recipe">
          {(loaded) => (
            <RecipeForm
              key={loaded.id}
              initialValues={toFormValues(loaded)}
              save={(input) => mutateAsync({ id: loaded.id, input })}
              onSaved={goBack}
              onCancel={goBack}
            />
          )}
        </QueryContent>
      )}
    </main>
  );
};
