import type { MenuDish } from '@grocery-planner/shared';
import { X } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/shared/ui/button';
import { useRemoveDish } from '../queries';
import { DayField } from './day-field';
import { PortionsField } from './portions-field';

interface DishRowProps {
  menuId: string;
  dish: MenuDish;
  days: ReadonlyArray<string>;
  onRemove: () => void;
}

export const DishRow = ({ menuId, dish, days, onRemove }: DishRowProps) => {
  const nameId = useId();
  const { mutate, isPending, isError } = useRemoveDish(menuId, dish.id);

  return (
    <div className="py-3">
      <fieldset aria-labelledby={nameId} className="min-w-0 space-y-3">
        <div className="flex items-center gap-2">
          <p id={nameId} className="min-w-0 flex-1 font-medium break-words">
            {dish.recipe.name}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${dish.recipe.name}`}
            disabled={isPending}
            onClick={() => {
              onRemove();
              mutate();
            }}
          >
            <X aria-hidden className="size-5" />
          </Button>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-start gap-3">
          <PortionsField menuId={menuId} dish={dish} />
          <DayField menuId={menuId} dish={dish} days={days} />
        </div>
        {isError && <p role="alert">Not removed. Check your connection and try again.</p>}
      </fieldset>
    </div>
  );
};
