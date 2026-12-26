import {
  amountText,
  countedNeed,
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
      {line.kind === 'product' && line.brandNote !== null && (
        <span className="text-sm text-muted-foreground">{line.brandNote}</span>
      )}
      {line.kind === 'product' && line.customQuantity !== null && (
        <span className="text-sm text-muted-foreground">{editedText(line)}</span>
      )}
      {line.kind === 'product' && !line.isNeeded && (
        <span className="text-sm text-muted-foreground">No longer needed</span>
      )}
      {line.kind === 'one_off' && <span className="text-sm text-muted-foreground">Extra</span>}
      {line.movedFrom !== null && (
        <span className="text-sm text-muted-foreground">
          Moved from {groupTitle(line.movedFrom)}
        </span>
      )}
    </span>
  );
};
