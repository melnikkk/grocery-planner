import type { MenuDish } from '@grocery-planner/shared';
import { useRef } from 'react';
import { Field } from '@/shared/ui/field';
import { Select } from '@/shared/ui/select';
import { formatWeekday } from '../calendar-days';
import { useChangeDishDay } from '../queries';
import { unsavedChange } from '../unsaved-change';
import { SaveRetry } from '@/shared/ui/save-retry';

interface DayFieldProps {
  menuId: string;
  dish: MenuDish;
  days: ReadonlyArray<string>;
}

export const DayField = ({ menuId, dish, days }: DayFieldProps) => {
  const change = useChangeDishDay(menuId, dish.id);
  const selectRef = useRef<HTMLSelectElement>(null);
  const { failed, latest } = unsavedChange(change, dish.day);
  // Sending a day that has left the menu again cannot work.
  const shown = latest === null || days.includes(latest) ? latest : dish.day;
  const outside = failed && shown !== latest;

  return (
    <div className="space-y-2">
      <Field label="Day" error={undefined}>
        {(field) => (
          <Select
            ref={selectRef}
            aria-label={`Day of ${dish.recipe.name}`}
            value={shown ?? ''}
            onChange={(event) => {
              change.mutate(event.target.value || null);
            }}
            {...field}
          >
            <option value="">Any day</option>
            {days.map((day) => (
              <option key={day} value={day}>
                {formatWeekday(day)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {outside && <p role="alert">Not saved. That day is no longer in the menu.</p>}
      {failed && !outside && (
        <SaveRetry
          label={`Try again to save the day of ${dish.recipe.name}`}
          onRetry={() => {
            selectRef.current?.focus();
            change.mutate(latest);
          }}
        />
      )}
    </div>
  );
};
