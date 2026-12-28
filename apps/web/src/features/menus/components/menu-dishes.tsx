import type { Menu, MenuDish, RecipeOverview } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { FloatingAction } from '@/shared/ui/floating-action';
import { cn } from '@/shared/ui/utils';
import { daysOfRange } from '../calendar-days';
import { groupDishesByDay, hasDatedDish } from '../group-dishes-by-day';
import { AddDishDialog } from './add-dish-dialog';
import { DayHeading } from './day-heading';
import { DishRow } from './dish-row';
import { RemovedDishNotice } from './removed-dish-notice';

interface MenuDishesProps {
  menu: Menu;
  recipes: UseQueryResult<ReadonlyArray<RecipeOverview>>;
}

export const MenuDishes = ({ menu, recipes }: MenuDishesProps) => {
  // The dish being added, which has no day when added with the main button.
  const [adding, setAdding] = useState<{ day?: string }>();
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const days = daysOfRange(menu);
  const showHeadings = hasDatedDish(menu.dishes);
  // Only the dish removed last can be put back.
  const [removed, setRemoved] = useState<MenuDish>();
  const { announce, liveRegion } = useAnnouncer();

  // Without a box of its own, so that the sticky notice can stay above the button from the
  // top of the page on.
  return (
    <>
      {menu.dishes.length === 0 && (
        <p className="text-muted-foreground">No dishes yet. Add the recipes you want to cook.</p>
      )}
      {/* Headings and rows are siblings, so that a row that changes its day is not remounted.
          While the notice is shown, a focused row has to clear it too. */}
      <div
        className={cn(
          'divide-y border-y empty:hidden',
          removed !== undefined && '[&_button]:scroll-mb-(--notice-max-height)',
        )}
      >
        {groupDishesByDay(menu.dishes, days).flatMap(({ day, dishes }) => {
          const rows = dishes.map((dish) => (
            <DishRow
              key={dish.id}
              menuId={menu.id}
              dish={dish}
              days={days}
              fallbackFocusRef={addButtonRef}
              onRemoved={(removedDish) => {
                setRemoved(removedDish.recipe.deleted ? undefined : removedDish);
                announce(`${removedDish.recipe.name} was removed`);
              }}
            />
          ));
          return showHeadings
            ? [
                <DayHeading
                  key={day ?? 'any-day'}
                  day={day}
                  empty={dishes.length === 0}
                  fallbackFocusRef={addButtonRef}
                  onAdd={(chosen) => {
                    setAdding({ day: chosen });
                  }}
                />,
              ].concat(rows)
            : rows;
        })}
      </div>
      {removed !== undefined && (
        <RemovedDishNotice
          key={removed.id}
          menuId={menu.id}
          dish={removed}
          days={days}
          fallbackFocusRef={addButtonRef}
          onRestored={() => {
            setRemoved(undefined);
            announce(`${removed.recipe.name} was added back`);
          }}
          onDismiss={() => {
            setRemoved(undefined);
            announce('');
          }}
        />
      )}
      {liveRegion}
      <FloatingAction>
        <DialogTrigger
          ref={addButtonRef}
          size="floating"
          onClick={() => {
            setAdding({});
          }}
        >
          <Plus aria-hidden className="size-5" />
          Add dish
        </DialogTrigger>
      </FloatingAction>
      {adding !== undefined && (
        <AddDishDialog
          menuId={menu.id}
          day={adding.day}
          recipes={recipes}
          fallbackFocusRef={addButtonRef}
          onDone={() => {
            setAdding(undefined);
          }}
        />
      )}
    </>
  );
};
