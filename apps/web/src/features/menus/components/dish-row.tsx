import type { MenuDish } from '@grocery-planner/shared';
import { X } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/shared/ui/button';
import { useRemoveDish } from '../queries';
import { PortionsField } from './portions-field';

interface DishRowProps {
  menuId: string;
  dish: MenuDish;
  onRemove: () => void;
}

export const DishRow = ({ menuId, dish, onRemove }: DishRowProps) => {
  const nameId = useId();
  const { mutate, isPending, isError } = useRemoveDish(menuId, dish.id);

  return (
    <li className="py-3">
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
        <PortionsField menuId={menuId} dish={dish} />
        {isError && <p role="alert">Not removed. Check your connection and try again.</p>}
      </fieldset>
    </li>
  );
};
