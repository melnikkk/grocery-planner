import type { MenuDish } from '@grocery-planner/shared';
import { useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { FoodWarnings } from '@/features/restrictions/components/food-warnings';
import { countText } from '@/shared/count-text';
import { useFocusFallback } from '@/shared/hooks/use-focus-fallback';
import { OpenButton } from '@/shared/ui/open-button';
import { useDishChanges } from '../use-dish-changes';
import { DishFailures } from './dish-failures';
import { DishSheet } from './dish-sheet';

interface DishRowProps {
  menuId: string;
  dish: MenuDish;
  days: ReadonlyArray<string>;
  fallbackFocusRef: RefObject<HTMLButtonElement | null>;
  onRemoved: (dish: MenuDish) => void;
}

export const DishRow = ({ menuId, dish, days, fallbackFocusRef, onRemoved }: DishRowProps) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLButtonElement>(null);
  // The changes are saved from here, so that one that fails after the sheet was closed is
  // still shown.
  const changes = useDishChanges(menuId, dish, days, onRemoved);

  // The row goes when the dish is removed.
  useFocusFallback(containerRef, fallbackFocusRef);

  return (
    <div ref={containerRef}>
      <OpenButton
        ref={rowRef}
        onOpen={() => {
          setOpen(true);
        }}
      >
        <span className="block font-medium">{dish.recipe.name}</span>
        <span className="block text-sm text-muted-foreground">
          {countText(changes.portions.shown, 'portion')}
        </span>
        <FoodWarnings productIds={dish.recipe.productIds} />
      </OpenButton>
      {!open && <DishFailures dishName={dish.recipe.name} changes={changes} focusRef={rowRef} />}
      {/* Outside the row, because moving a row would take its open dialog off the top layer. */}
      {open &&
        createPortal(
          <DishSheet
            menuId={menuId}
            dish={dish}
            days={days}
            changes={changes}
            fallbackFocusRef={fallbackFocusRef}
            onRemoved={onRemoved}
            onClose={() => {
              setOpen(false);
            }}
          />,
          document.body,
        )}
    </div>
  );
};
