import { Plus } from 'lucide-react';
import { useRef, type RefObject } from 'react';
import { useFocusFallback } from '@/shared/hooks/use-focus-fallback';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { formatWeekday } from '../calendar-days';

interface DayHeadingProps {
  day: string | null;
  empty: boolean;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onAdd: (day: string) => void;
}

export const DayHeading = ({ day, empty, fallbackFocusRef, onAdd }: DayHeadingProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  // The plus goes when its day leaves the menu, or when no dish has a day any more.
  useFocusFallback(containerRef, fallbackFocusRef);

  return (
    <div ref={containerRef} className="flex min-h-11 items-center justify-between gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="font-semibold">{day === null ? 'Any day' : formatWeekday(day)}</h2>
        {empty && <p className="text-sm text-muted-foreground">Nothing yet</p>}
      </div>
      {day !== null && (
        <DialogTrigger
          variant="ghost"
          size="icon"
          aria-label={`Add a dish on ${formatWeekday(day)}`}
          onClick={() => {
            onAdd(day);
          }}
        >
          <Plus aria-hidden className="size-5" />
        </DialogTrigger>
      )}
    </div>
  );
};
