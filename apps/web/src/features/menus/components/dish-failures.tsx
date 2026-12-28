import type { RefObject } from 'react';
import { ErrorMessage } from '@/shared/ui/error-message';
import { SaveRetry } from '@/shared/ui/save-retry';
import type { DishChanges } from '../use-dish-changes';

interface DishFailuresProps {
  dishName: string;
  changes: DishChanges;
  // The button that retries disappears, so focus moves to one that stays.
  focusRef: RefObject<HTMLElement | null>;
}

export const DishFailures = ({ dishName, changes, focusRef }: DishFailuresProps) => {
  const { portions, day, removal } = changes;

  return (
    <div className="space-y-2 pb-3 empty:hidden">
      {portions.problem === 'retry' && (
        <SaveRetry
          label={`Try again to save the portions of ${dishName}`}
          onRetry={() => {
            focusRef.current?.focus();
            portions.save(portions.shown);
          }}
        />
      )}
      {day.problem === 'retry' && (
        <SaveRetry
          label={`Try again to save the day of ${dishName}`}
          onRetry={() => {
            focusRef.current?.focus();
            day.save(day.shown);
          }}
        />
      )}
      {day.problem === 'leftMenu' && (
        <ErrorMessage>Not saved. That day is no longer in the menu.</ErrorMessage>
      )}
      {removal.failed && (
        <ErrorMessage>Not removed. Check your connection and try again.</ErrorMessage>
      )}
    </div>
  );
};
