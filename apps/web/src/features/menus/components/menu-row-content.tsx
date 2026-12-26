import type { MenuOverview } from '@grocery-planner/shared';
import { formatDateRange } from '../calendar-days';

const progressText = ({ taken, open }: MenuOverview['shopping']): string => {
  if (open > 0) {
    return `${taken} of ${taken + open} bought`;
  }
  return taken > 0 ? 'Shopping done' : 'Nothing to buy';
};

// Screen readers join the parts of a link, so a hidden comma keeps them apart.
const pause = <span className="sr-only">, </span>;

export const MenuRowContent = ({ menu }: { menu: MenuOverview }) => (
  <>
    <span className="block">
      {formatDateRange(menu)}
      {menu.current && (
        <>
          {pause}
          <span className="ml-2 inline-block rounded-full border border-foreground px-2 text-xs">
            Now
          </span>
        </>
      )}
    </span>
    {pause}
    <span className="line-clamp-2 text-sm font-normal text-muted-foreground">
      {menu.dishNames.length === 0 ? 'No dishes yet' : [...new Set(menu.dishNames)].join(', ')}
    </span>
    {pause}
    <span className="block text-sm font-normal text-muted-foreground">
      {progressText(menu.shopping)}
    </span>
  </>
);
