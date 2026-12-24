import { useNavigate } from 'react-router';
import { RecipeForm } from '@/features/recipes/components/recipe-form';
import { usePageTitle } from '@/shared/hooks/use-page-title';

export const NewRecipePage = () => {
  usePageTitle('New recipe');
  const navigate = useNavigate();

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">New recipe</h1>
      <RecipeForm
        onSaved={({ id }) => {
          void navigate(`/recipes/${id}`, { replace: true });
        }}
      />
    </main>
  );
};
