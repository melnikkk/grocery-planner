import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { openCount } from '../line-changes';
import { useList, useListWithChanges } from '../queries';

export const ShoppingListLink = ({ menuId }: { menuId: string }) => {
  const { data } = useList(menuId);
  const { lines } = useListWithChanges(menuId);
  const open = openCount(lines);
  const count = data === undefined ? '' : `: ${open === 0 ? 'nothing' : open} to buy`;

  return (
    <Link
      to={`/shopping/${menuId}`}
      className="flex min-h-11 items-center justify-between gap-3 rounded-md border border-muted-foreground px-4 py-2 font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
    >
      <span>Shopping list{count}</span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </Link>
  );
};
