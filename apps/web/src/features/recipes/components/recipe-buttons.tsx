import type { Recipe } from '@grocery-planner/shared';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { buttonVariants } from '@/shared/ui/button';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { DeleteRecipeDialog } from './delete-recipe-dialog';

interface RecipeButtonsProps {
  recipe: Recipe;
  remove: () => Promise<void>;
  onRemoved: () => void;
  onAddToMenu: () => void;
}

export const RecipeButtons = ({ recipe, remove, onRemoved, onAddToMenu }: RecipeButtonsProps) => {
  const [confirming, setConfirming] = useState(false);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="flex flex-wrap gap-3">
      <DialogTrigger variant="outline" onClick={onAddToMenu}>
        Add to a menu
      </DialogTrigger>
      <Link to={`/recipes/${recipe.id}/edit`} className={buttonVariants({ variant: 'outline' })}>
        Edit
      </Link>
      <DialogTrigger
        ref={deleteButtonRef}
        variant="outline"
        onClick={() => {
          setConfirming(true);
        }}
      >
        Delete
      </DialogTrigger>
      {confirming && (
        <DeleteRecipeDialog
          recipe={recipe}
          remove={remove}
          onRemoved={onRemoved}
          fallbackFocusRef={deleteButtonRef}
          onCancel={() => {
            setConfirming(false);
          }}
        />
      )}
    </div>
  );
};
