import { amountText, countedNeed, quantityNeed, type ListLine } from '@grocery-planner/shared';
import { FoodWarnings } from '@/features/restrictions/components/food-warnings';
import { cn } from '@/shared/ui/utils';
import { isTaken } from '../line-changes';
import { lineNotes } from '../line-notes';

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
      {amount !== null && <span className="text-muted-foreground">{amount}</span>}
      {lineNotes(line).map((note) => (
        <span key={note} className="text-sm text-muted-foreground">
          {note}
        </span>
      ))}
      {line.kind === 'product' && <FoodWarnings productIds={[line.productId]} />}
    </span>
  );
};
