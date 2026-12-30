import type { ListLine } from '@grocery-planner/shared';
import { Checkbox } from '@/shared/ui/checkbox';
import { isTaken } from '../line-changes';
import { LineDetails } from './line-details';

interface TickControlProps {
  detailsId: string;
  line: ListLine;
  onTick: (taken: boolean) => void;
}

export const TickControl = ({ detailsId, line, onTick }: TickControlProps) => (
  <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3">
    <Checkbox
      className="size-6"
      checked={isTaken(line)}
      onChange={(event) => {
        onTick(event.target.checked);
      }}
    />
    <LineDetails id={detailsId} line={line} />
  </label>
);
