import type { RecipeSummary } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useState, type RefObject } from 'react';
import { Link } from 'react-router';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button, buttonVariants } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { NameSearch } from '@/shared/ui/name-search';
import { QueryContent } from '@/shared/ui/query-content';
import { useAddDish } from '../queries';

interface AddDishDialogProps {
  menuId: string;
  recipes: UseQueryResult<ReadonlyArray<RecipeSummary>>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onDone: () => void;
}

export const AddDishDialog = ({
  menuId,
  recipes,
  fallbackFocusRef,
  onDone,
}: AddDishDialogProps) => {
  const { mutate, isPending, error } = useAddDish(menuId);
  const [search, setSearch] = useState('');

  return (
    <Dialog
      title="Add a dish"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onDone}
    >
      <QueryContent query={recipes} name="recipes">
        {(loaded) => (
          <>
            <NameSearch
              items={loaded}
              noun="recipe"
              emptyMessage="No recipes yet. Save a recipe first, then add it here."
              search={search}
              onSearchChange={setSearch}
            >
              {(found) => (
                <ul className="max-h-[40dvh] divide-y overflow-y-auto border-y empty:hidden">
                  {found.map((recipe) => (
                    <li key={recipe.id}>
                      <button
                        type="button"
                        disabled={isPending}
                        className="flex min-h-11 w-full items-center px-1 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground disabled:opacity-50"
                        onClick={() => {
                          mutate({ recipeId: recipe.id }, { onSuccess: onDone });
                        }}
                      >
                        <span className="min-w-0 break-words">{recipe.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </NameSearch>
            {loaded.length === 0 && (
              <Link to="/recipes/new" className={buttonVariants()}>
                Add recipe
              </Link>
            )}
          </>
        )}
      </QueryContent>
      {error !== null && (
        <p role="alert">
          {saveFailureMessage(error, {
            NOT_FOUND: 'Not saved. This menu was deleted.',
            RECIPE_NOT_FOUND: 'Not saved. This recipe was deleted.',
          })}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="button" variant="outline" disabled={isPending} onClick={onDone}>
          Cancel
        </Button>
      </div>
    </Dialog>
  );
};
