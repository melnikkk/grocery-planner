import type { Menu, RecipeSummary } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { AddDishDialog } from './add-dish-dialog';
import { DishRow } from './dish-row';

interface MenuDishesProps {
  menu: Menu;
  recipes: UseQueryResult<ReadonlyArray<RecipeSummary>>;
}

export const MenuDishes = ({ menu, recipes }: MenuDishesProps) => {
  const [adding, setAdding] = useState(false);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Dishes</h2>
      {menu.dishes.length === 0 && (
        <p className="text-muted-foreground">No dishes yet. Add the recipes you want to cook.</p>
      )}
      <ul className="divide-y border-y empty:hidden">
        {menu.dishes.map((dish) => (
          <DishRow
            key={dish.id}
            menuId={menu.id}
            dish={dish}
            onRemove={() => {
              addButtonRef.current?.focus();
            }}
          />
        ))}
      </ul>
      <DialogTrigger
        ref={addButtonRef}
        onClick={() => {
          setAdding(true);
        }}
      >
        Add dish
      </DialogTrigger>
      {adding && (
        <AddDishDialog
          menuId={menu.id}
          recipes={recipes}
          fallbackFocusRef={addButtonRef}
          onDone={() => {
            setAdding(false);
          }}
        />
      )}
    </section>
  );
};
