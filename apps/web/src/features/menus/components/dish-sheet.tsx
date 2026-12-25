import type { MenuDish } from '@grocery-planner/shared';
import { useRef, type RefObject } from 'react';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { SheetDangerAction } from '@/shared/ui/sheet-danger-action';
import type { DishChanges } from '../use-dish-changes';
import { DayChoice } from './day-choice';
import { DishFailures } from './dish-failures';
import { PortionsStepper } from './portions-stepper';

interface DishSheetProps {
  dish: MenuDish;
  days: ReadonlyArray<string>;
  changes: DishChanges;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

export const DishSheet = ({ dish, days, changes, fallbackFocusRef, onClose }: DishSheetProps) => {
  const doneRef = useRef<HTMLButtonElement>(null);
  const { portions, day, removal } = changes;

  return (
    <Dialog
      title={dish.recipe.name}
      placement="bottom"
      busy={false}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onClose}
    >
      <PortionsStepper portions={portions.shown} onChange={portions.save} />
      <DayChoice days={days} day={day.shown} onChoose={day.save} />
      <DishFailures dishName={dish.recipe.name} changes={changes} focusRef={doneRef} />
      <div className="flex flex-col gap-3">
        {dish.recipe.deleted ? (
          <p className="text-muted-foreground">This recipe was deleted.</p>
        ) : (
          <Link
            to={`/recipes/${dish.recipe.id}`}
            className={buttonVariants({ variant: 'outline' })}
          >
            Open recipe
          </Link>
        )}
        <Button ref={doneRef} type="button" onClick={onClose}>
          Done
        </Button>
      </div>
      <SheetDangerAction
        disabled={removal.isPending}
        onClick={() => {
          onClose();
          removal.remove();
        }}
      >
        Remove from menu
      </SheetDangerAction>
    </Dialog>
  );
};
