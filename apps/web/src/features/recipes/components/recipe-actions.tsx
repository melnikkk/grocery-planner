import type { Recipe } from '@grocery-planner/shared';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { buttonVariants } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';

interface RecipeActionsProps {
  recipe: Recipe;
  remove: () => Promise<void>;
  onRemoved: () => void;
}

export const RecipeActions = ({ recipe, remove, onRemoved }: RecipeActionsProps) => {
  const [confirming, setConfirming] = useState(false);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="flex gap-3">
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
        <ConfirmDialog
          title={`Delete ${recipe.name}?`}
          description="It will be deleted for everyone in the household."
          confirmLabel="Delete"
          failureMessage={() => 'Not deleted. Check your connection and try again.'}
          fallbackFocusRef={deleteButtonRef}
          action={remove}
          onDone={onRemoved}
          onCancel={() => {
            setConfirming(false);
          }}
        />
      )}
    </div>
  );
};
