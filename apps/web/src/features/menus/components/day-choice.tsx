import { useId } from 'react';
import { RadioChip } from '@/shared/ui/radio-chip';
import { dayFormatAmong, formatWeekday } from '../calendar-days';

interface DayChoiceProps {
  days: ReadonlyArray<string>;
  day: string | null;
  onChoose: (day: string | null) => void;
}

export const DayChoice = ({ days, day, onChoose }: DayChoiceProps) => {
  const name = useId();
  const formatDay = dayFormatAmong(days);

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 font-medium">Day</legend>
      {/* The padding keeps the focus outline from being cut off. */}
      <div className="grid max-h-[30dvh] grid-cols-3 gap-2 overflow-y-auto p-1">
        <RadioChip
          name={name}
          label="Any day"
          chosen={day === null}
          onChoose={() => {
            onChoose(null);
          }}
        />
        {days.map((offered) => (
          <RadioChip
            key={offered}
            name={name}
            label={formatDay(offered)}
            fullLabel={formatWeekday(offered)}
            chosen={offered === day}
            onChoose={() => {
              onChoose(offered);
            }}
          />
        ))}
      </div>
    </fieldset>
  );
};
