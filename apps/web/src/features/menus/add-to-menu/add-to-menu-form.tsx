import type { MenuOverview } from '@grocery-planner/shared';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { countText } from '@/shared/count-text';
import { Button, buttonVariants } from '@/shared/ui/button';
import { Select } from '@/shared/ui/select';
import { daysOfRange, formatDateRange } from '../calendar-days';
import { DayChoice } from '../dishes/day-choice';
import { PortionsStepper } from '../dishes/portions-stepper';

interface AddToMenuFormProps {
  // Current and coming menus, in the order of the list: the latest start date first.
  menus: ReadonlyArray<MenuOverview>;
  recipePortions: number;
  busy: boolean;
  onAdd: (menu: MenuOverview, dish: { portions: number; day: string | null }) => void;
}

const menuStatusText = ({ current, dishNames }: MenuOverview): string => {
  if (dishNames.length === 0) {
    return current ? 'On now, no dishes yet' : 'No dishes yet';
  }
  const dishes = countText(dishNames.length, 'dish', 'dishes');
  return current ? `On now, ${dishes}` : dishes;
};

export const AddToMenuForm = ({ menus, recipePortions, busy, onAdd }: AddToMenuFormProps) => {
  const menuId = useId();
  const statusId = useId();
  const [choice, setChoice] = useState<{ menuId: string; day: string | null }>();
  const [chosenPortions, setChosenPortions] = useState<number>();
  // Live updates can remove or end the chosen menu, or change its dates.
  const chosen = menus.find(({ id }) => id === choice?.menuId);
  const menu = chosen ?? menus.find(({ current }) => current) ?? menus.at(-1);
  if (menu === undefined) {
    return (
      <>
        <p>No current or coming menus. Add one first.</p>
        <Link to="/menus/new" className={buttonVariants()}>
          Add menu
        </Link>
      </>
    );
  }
  const days = daysOfRange(menu);
  const day =
    chosen === undefined ? null : (days.find((offered) => offered === choice?.day) ?? null);
  const portions = chosenPortions ?? recipePortions;

  return (
    <>
      <div className="space-y-2">
        <label htmlFor={menuId} className="block font-medium">
          Menu
        </label>
        <Select
          id={menuId}
          aria-describedby={statusId}
          value={menu.id}
          onChange={(event) => {
            setChoice({ menuId: event.target.value, day: null });
          }}
        >
          {menus.map((offered) => (
            <option key={offered.id} value={offered.id}>
              {formatDateRange(offered)}
            </option>
          ))}
        </Select>
        <p id={statusId} className="text-sm text-muted-foreground">
          {menuStatusText(menu)}
        </p>
      </div>
      <PortionsStepper portions={portions} onChange={setChosenPortions} />
      <DayChoice
        days={days}
        day={day}
        onChoose={(picked) => {
          setChoice({ menuId: menu.id, day: picked });
        }}
      />
      <Button
        type="button"
        disabled={busy}
        onClick={() => {
          onAdd(menu, { portions, day });
        }}
      >
        Add to menu
      </Button>
    </>
  );
};
