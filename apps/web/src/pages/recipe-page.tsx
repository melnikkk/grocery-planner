import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AddToMenuDialog } from '@/features/menus/add-to-menu/add-to-menu-dialog';
import { RecipeActions } from '@/features/recipes/browsing/recipe-actions';
import { RecipeDetails } from '@/features/recipes/browsing/recipe-details';
import { useDeleteRecipe } from '@/features/recipes/mutations';
import { useRecipe } from '@/features/recipes/queries';
import { isMissingRecord } from '@/shared/api/missing-record';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { ActionsButton } from '@/shared/ui/actions-button';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { ErrorMessage } from '@/shared/ui/error-message';
import { FloatingAction } from '@/shared/ui/floating-action';
import { PageHeader } from '@/shared/ui/page-header';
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
  const openAddToMenu = (): void => {
    setAdding(true);
  };

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <Link
        to="/recipes"
        className="inline-flex min-h-11 items-center underline underline-offset-4"
      >
        Back to recipes
      </Link>
      <PageHeader title={title} headingRef={headingRef}>
        {recipe.data !== undefined && !missing && (
          <ActionsButton label={`More actions for ${recipe.data.name}`}>
            {(close) => (
              <RecipeActions
                recipe={recipe.data}
                remove={() => deletion.mutateAsync(id)}
                onRemoved={() => {
                  void navigate('/recipes', { replace: true });
                }}
                onAddToMenu={openAddToMenu}
                fallbackFocusRef={headingRef}
                onClose={close}
              />
            )}
          </ActionsButton>
        )}
      </PageHeader>
      {missing ? (
        <ErrorMessage>This recipe does not exist.</ErrorMessage>
      ) : (
        <QueryContent query={recipe} name="recipe">
          {(loaded) => (
            <>
              <RecipeDetails recipe={loaded} />
              <FloatingAction>
                <DialogTrigger size="floating" onClick={openAddToMenu}>
                  <Plus aria-hidden className="size-5" />
                  Add to a menu
                </DialogTrigger>
              </FloatingAction>
              {adding && (
                <AddToMenuDialog
                  recipe={{
                    ...loaded,
                    productIds: loaded.ingredients.map(({ product }) => product.id),
                  }}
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
