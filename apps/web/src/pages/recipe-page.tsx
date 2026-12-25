import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AddToMenuDialog } from '@/features/menus/components/add-to-menu-dialog';
import { RecipeButtons } from '@/features/recipes/components/recipe-buttons';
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
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [adding, setAdding] = useState(false);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <Link
        to="/recipes"
        className="inline-flex min-h-11 items-center underline underline-offset-4"
      >
        Back to recipes
      </Link>
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold break-words">
        {title}
      </h1>
      {missing ? (
        <p role="alert">This recipe does not exist.</p>
      ) : (
        <QueryContent query={recipe} name="recipe">
          {(loaded) => (
            <>
              <RecipeDetails recipe={loaded} />
              <RecipeButtons
                recipe={loaded}
                remove={() => deletion.mutateAsync(loaded.id)}
                onRemoved={() => {
                  void navigate('/recipes', { replace: true });
                }}
                onAddToMenu={() => {
                  setAdding(true);
                }}
              />
              {adding && (
                <AddToMenuDialog
                  recipe={loaded}
                  fallbackFocusRef={headingRef}
                  onClose={() => {
                    setAdding(false);
                  }}
                />
              )}
            </>
          )}
        </QueryContent>
      )}
    </main>
  );
};
