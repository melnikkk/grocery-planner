import type { MenuDish } from '@grocery-planner/shared';
import { useRef, type RefObject } from 'react';
import { useFocusFallback } from '@/shared/hooks/use-focus-fallback';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { addDishFailureMessage } from '../add-dish-failure-message';
import { useAddDish } from '../queries';
import { removedDishMessage } from '../removed-dish-message';

interface RemovedDishNoticeProps {
  menuId: string;
  dish: MenuDish;
  days: ReadonlyArray<string>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onRestored: () => void;
  onDismiss: () => void;
}

export const RemovedDishNotice = ({
  menuId,
  dish,
  days,
  fallbackFocusRef,
  onRestored,
  onDismiss,
}: RemovedDishNoticeProps) => {
  const noticeRef = useRef<HTMLDivElement>(null);
  const { mutate, isPending, error } = useAddDish();
  useFocusFallback(noticeRef, fallbackFocusRef);
  const { title, explanation } = removedDishMessage(dish);

  const undo = (): void => {
    if (isPending) {
      return;
    }
    // The dates of the menu may have changed since the dish was removed.
    const day = dish.day !== null && days.includes(dish.day) ? dish.day : null;
    mutate(
      { menuId, input: { recipeId: dish.recipe.id, portions: dish.portions, day } },
      { onSuccess: onRestored },
    );
  };

  // Sticky, so that it takes its own room at the end of the list. It is never taller than the
  // room that the rows above it make for it, and scrolls inside when its text needs more.
  // The buttons take the focus when clicked, so that it can be passed on when they go. They
  // are not disabled, which would take the focus from them.
  return (
    <div
      ref={noticeRef}
      className="sticky bottom-(--floating-action-clearance) max-h-(--notice-max-height) space-y-2 overflow-y-auto rounded-lg border border-muted-foreground bg-background p-3 shadow-lg"
    >
      <p className="line-clamp-2 break-words">{title}</p>
      {explanation !== undefined && <p>{explanation}</p>}
      {error !== null && <p role="alert">{addDishFailureMessage(error)}</p>}
      <div className="flex justify-end gap-3">
        <DialogTrigger
          variant="ghost"
          aria-disabled={isPending}
          onClick={() => {
            if (!isPending) {
              onDismiss();
            }
          }}
        >
          Dismiss
        </DialogTrigger>
        {explanation === undefined && (
          <DialogTrigger aria-disabled={isPending} onClick={undo}>
            Undo
          </DialogTrigger>
        )}
      </div>
    </div>
  );
};
