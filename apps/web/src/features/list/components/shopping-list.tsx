import type { ListLine } from '@grocery-planner/shared';
import { Link } from 'react-router';
import { buttonVariants } from '@/shared/ui/button';
import { groupLines } from '../group-lines';
import { ListSection } from './list-section';

interface ShoppingListProps {
  lines: ReadonlyArray<ListLine>;
  dishesPath: string;
}

export const ShoppingList = ({ lines, dishesPath }: ShoppingListProps) => {
  if (lines.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-muted-foreground">The list is empty. It fills from the menu’s dishes.</p>
        <Link to={dishesPath} className={buttonVariants({ variant: 'outline' })}>
          Go to the dishes
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {groupLines(lines).map((group) => (
        <ListSection key={group.key} group={group} />
      ))}
    </div>
  );
};
