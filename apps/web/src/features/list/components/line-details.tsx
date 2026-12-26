import {
  amountText,
  countedNeed,
  partsText,
  quantityNeed,
  type ListLine,
  type ProductLine,
} from '@grocery-planner/shared';
import { cn } from '@/shared/ui/utils';
import { calculatedText } from '../calculated-text';
import { groupTitle } from '../group-lines';
import { isTaken } from '../line-changes';

const editedText = (line: ProductLine): string => {
  const calculated = calculatedText(line);
  return calculated === null ? 'Edited' : `Edited · the menu needs ${calculated}`;
};

interface LineDetailsProps {
  id: string;
  line: ListLine;
}

export const LineDetails = ({ id, line }: LineDetailsProps) => {
  const amount = amountText(
    line.kind === 'product'
      ? { need: countedNeed(line), pack: line.pack }
      : { need: quantityNeed(line.quantity), pack: null },
  );

  const parts = line.kind === 'product' ? partsText(line) : null;
  // A manual amount counts for nothing on a line that only holds an extra.
  const edited =
    line.kind === 'product' &&
    line.customQuantity !== null &&
    (line.isNeeded || line.extra === null);

  return (
    <span
      id={id}
      className={cn(
        'flex min-w-0 flex-1 flex-col justify-center break-words',
        isTaken(line) && 'text-muted-foreground line-through',
      )}
    >
      <span className="font-medium">{line.name}</span>
      {amount !== null && <span>{amount}</span>}
      {parts !== null && <span className="text-sm text-muted-foreground">{parts}</span>}
      {line.kind === 'product' && line.brandNote !== null && (
        <span className="text-sm text-muted-foreground">{line.brandNote}</span>
      )}
      {edited && <span className="text-sm text-muted-foreground">{editedText(line)}</span>}
      {line.kind === 'product' && !line.isNeeded && line.extra === null && (
        <span className="text-sm text-muted-foreground">No longer needed</span>
      )}
      {line.movedFrom !== null && (
        <span className="text-sm text-muted-foreground">
          Moved from {groupTitle(line.movedFrom)}
        </span>
      )}
    </span>
  );
};
