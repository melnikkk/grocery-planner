import type { RecipeOverview } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useState, type RefObject } from 'react';
import { Link } from 'react-router';
import { FoodWarnings } from '@/features/restrictions/components/food-warnings';
import { FoodWarningsNotice } from '@/features/restrictions/components/food-warnings-notice';
import { Button, buttonVariants } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { FocusedAlert } from '@/shared/ui/focused-alert';
import { NameSearch } from '@/shared/ui/name-search';
import { QueryContent } from '@/shared/ui/query-content';
import { addDishFailureMessage } from '../add-dish-failure-message';
import { formatWeekday } from '../calendar-days';
import { useAddDish } from '../queries';

interface AddDishDialogProps {
  menuId: string;
  day: string | undefined;
  recipes: UseQueryResult<ReadonlyArray<RecipeOverview>>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onDone: () => void;
}

export const AddDishDialog = ({
  menuId,
  day,
  recipes,
  fallbackFocusRef,
  onDone,
}: AddDishDialogProps) => {
  const { mutate, isPending, error } = useAddDish();
  const [search, setSearch] = useState('');

  return (
    <Dialog
      title={day === undefined ? 'Add a dish' : `Add a dish on ${formatWeekday(day)}`}
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onDone}
    >
      <FoodWarningsNotice />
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
                          mutate(
                            { menuId, input: { recipeId: recipe.id, day } },
                            { onSuccess: onDone },
                          );
                        }}
                      >
                        <span className="min-w-0 break-words">
                          {recipe.name}
                          <FoodWarnings productIds={recipe.productIds} />
                        </span>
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
      {error !== null && <FocusedAlert>{addDishFailureMessage(error)}</FocusedAlert>}
      <div className="flex justify-end">
        <Button type="button" variant="outline" disabled={isPending} onClick={onDone}>
          Cancel
        </Button>
      </div>
    </Dialog>
  );
};
