import type { MenuSummary, RecipeSummary } from '@grocery-planner/shared';
import { useState, type RefObject } from 'react';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { focusOnMount } from '@/shared/ui/focus-on-mount';
import { FocusedAlert } from '@/shared/ui/focused-alert';
import { QueryContent } from '@/shared/ui/query-content';
import { SheetActions } from '@/shared/ui/sheet-actions';
import { addDishFailureMessage } from '../add-dish-failure-message';
import { formatDateRange } from '../calendar-days';
import { useAddDish, useMenus } from '../queries';
import { AddToMenuForm } from './add-to-menu-form';

interface AddToMenuDialogProps {
  recipe: Pick<RecipeSummary, 'id' | 'name' | 'portions'>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

export const AddToMenuDialog = ({ recipe, fallbackFocusRef, onClose }: AddToMenuDialogProps) => {
  const menus = useMenus();
  const { mutate, isPending, error } = useAddDish();
  const [added, setAdded] = useState<MenuSummary | undefined>();

  return (
    <Dialog
      title={`Add ${recipe.name} to a menu`}
      placement="bottom"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onClose}
    >
      {/* Always there, so that screen readers announce what appears in it. */}
      <output className={added === undefined ? 'sr-only' : 'block'}>
        {added !== undefined && `Added to ${formatDateRange(added)}.`}
      </output>
      {added === undefined ? (
        <SheetActions busy={isPending} onCancel={onClose}>
          <QueryContent query={menus} name="menus">
            {(loaded) => (
              <AddToMenuForm
                menus={loaded.filter((menu) => !menu.ended)}
                recipePortions={recipe.portions}
                busy={isPending}
                onAdd={(menu, dish) => {
                  mutate(
                    { menuId: menu.id, input: { recipeId: recipe.id, ...dish } },
                    {
                      onSuccess: () => {
                        setAdded(menu);
                      },
                    },
                  );
                }}
              />
            )}
          </QueryContent>
          {error !== null && <FocusedAlert>{addDishFailureMessage(error)}</FocusedAlert>}
        </SheetActions>
      ) : (
        <div className="flex flex-col gap-3">
          <Link to={`/menus/${added.id}`} className={buttonVariants({ variant: 'outline' })}>
            Open menu
          </Link>
          <Button ref={focusOnMount} type="button" onClick={onClose}>
            Done
          </Button>
        </div>
      )}
    </Dialog>
  );
};
