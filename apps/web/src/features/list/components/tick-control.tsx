import type { ListLine } from '@grocery-planner/shared';
import { isTaken } from '../status-changes';
import { LineDetails } from './line-details';

interface TickControlProps {
  line: ListLine;
  onTick: (taken: boolean) => void;
}

export const TickControl = ({ line, onTick }: TickControlProps) => (
  <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3">
    <input
      type="checkbox"
      className="size-6 shrink-0 accent-foreground"
      checked={isTaken(line)}
      onChange={(event) => {
        onTick(event.target.checked);
      }}
    />
    <LineDetails line={line} />
  </label>
);
