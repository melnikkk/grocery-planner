import { useNavigate } from 'react-router';
import { RecipeForm } from '@/features/recipes/editing/recipe-form';
import { useAddRecipe } from '@/features/recipes/mutations';
import { emptyRecipe } from '@/features/recipes/editing/recipe-form-values';
import { usePageTitle } from '@/shared/hooks/use-page-title';

export const NewRecipePage = () => {
  usePageTitle('New recipe');
  const navigate = useNavigate();
  const { mutateAsync } = useAddRecipe();

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">New recipe</h1>
      <RecipeForm
        initialValues={emptyRecipe}
        save={mutateAsync}
        onCancel={() => {
          void navigate('/recipes');
        }}
        onSaved={({ id }) => {
          void navigate(`/recipes/${id}`, { replace: true });
        }}
      />
    </main>
  );
};
