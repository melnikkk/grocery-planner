import { amountText, type ListLine } from '@grocery-planner/shared';

export const LineRow = ({ line }: { line: ListLine }) => {
  const amount = amountText(line);

  return (
    <li className="flex min-h-11 flex-col justify-center py-2 break-words">
      <span className="font-medium">{line.name}</span>
      {amount !== null && <span>{amount}</span>}
      {line.brandNote !== null && (
        <span className="text-sm text-muted-foreground">{line.brandNote}</span>
      )}
    </li>
  );
};
