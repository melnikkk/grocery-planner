import type { MenuOverview } from '@grocery-planner/shared';
import { SpokenPause } from '@/shared/ui/spoken-pause';
import { formatDateRange } from '../calendar-days';

const progressText = ({ taken, open }: MenuOverview['shopping']): string => {
  if (open > 0) {
    return `${taken} of ${taken + open} bought`;
  }
  return taken > 0 ? 'Shopping done' : 'Nothing to buy';
};

export const MenuRowContent = ({ menu }: { menu: MenuOverview }) => (
  <>
    <span className="block">
      {formatDateRange(menu)}
      {menu.current && (
        <>
          <SpokenPause />
          <span className="ml-2 inline-block rounded-full bg-accent px-2 text-xs text-accent-foreground">
            Now
          </span>
        </>
      )}
    </span>
    <SpokenPause />
    <span className="line-clamp-2 text-sm font-normal text-muted-foreground">
      {menu.dishNames.length === 0 ? 'No dishes yet' : [...new Set(menu.dishNames)].join(', ')}
    </span>
    <SpokenPause />
    <span className="block text-sm font-normal text-primary">{progressText(menu.shopping)}</span>
  </>
);
