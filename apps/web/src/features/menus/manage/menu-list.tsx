import type { MenuOverview } from '@grocery-planner/shared';
import { useState, type RefObject } from 'react';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { LinkRow } from '@/shared/ui/link-row';
import { formatDateRange } from '../calendar-days';
import { useDeleteMenu } from '../mutations';
import { MenuActions } from './menu-actions';
import { MenuRowContent } from './menu-row-content';

interface MenuListProps {
  menus: ReadonlyArray<MenuOverview>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

export const MenuList = ({ menus, fallbackFocusRef }: MenuListProps) => {
  const { mutateAsync } = useDeleteMenu();
  const { announce, liveRegion } = useAnnouncer();
  const [openId, setOpenId] = useState<string | undefined>();
  // Someone else can delete the menu whose actions are open.
  const open = menus.find((menu) => menu.id === openId);
  const close = (): void => {
    setOpenId(undefined);
  };

  return (
    <>
      {menus.length === 0 ? (
        <p className="text-muted-foreground">
          No menus yet. Add one to choose what to cook for a period.
        </p>
      ) : (
        <ul className="divide-y border-y">
          {menus.map((menu) => (
            <LinkRow
              key={menu.id}
              to={`/menus/${menu.id}`}
              actionsLabel={`More actions for ${formatDateRange(menu)}`}
              onActions={() => {
                setOpenId(menu.id);
              }}
            >
              <MenuRowContent menu={menu} />
            </LinkRow>
          ))}
        </ul>
      )}
      {open !== undefined && (
        <MenuActions
          menu={open}
          remove={() => mutateAsync(open.id)}
          onRemoved={() => {
            close();
            announce(`The menu for ${formatDateRange(open)} was deleted`);
          }}
          onClose={close}
          fallbackFocusRef={fallbackFocusRef}
        />
      )}
      {liveRegion}
    </>
  );
};
