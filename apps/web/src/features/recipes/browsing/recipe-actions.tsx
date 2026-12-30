import type { RecipeSummary } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { Link } from 'react-router';
import { ActionsSheet } from '@/shared/ui/actions-sheet';
import { Button, buttonVariants } from '@/shared/ui/button';
import { DeleteRecipeDialog } from './delete-recipe-dialog';

interface RecipeActionsProps {
  recipe: RecipeSummary;
  remove: () => Promise<void>;
  onRemoved: () => void;
  onAddToMenu: () => void;
  onClose: () => void;
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

export const RecipeActions = ({
  recipe,
  remove,
  onRemoved,
  onAddToMenu,
  onClose,
  fallbackFocusRef,
}: RecipeActionsProps) => (
  <ActionsSheet
    title={recipe.name}
    confirmation={
      <DeleteRecipeDialog
        recipe={recipe}
        remove={remove}
        onRemoved={onRemoved}
        onCancel={onClose}
        fallbackFocusRef={fallbackFocusRef}
      />
    }
    fallbackFocusRef={fallbackFocusRef}
    onClose={onClose}
  >
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        onClose();
        onAddToMenu();
      }}
    >
      Add to a menu
    </Button>
    <Link to={`/recipes/${recipe.id}/edit`} className={buttonVariants({ variant: 'outline' })}>
      Edit
    </Link>
  </ActionsSheet>
);
