import type { Menu, MenuSummary } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { Check, ChevronDown } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { QueryContent } from '@/shared/ui/query-content';
import { formatDateRange, formatShortDateRange } from '../calendar-days';

interface MenuSwitcherProps {
  menuId: string;
  // Shown until the menu has loaded.
  title: string;
  menu: Menu | undefined;
  menus: UseQueryResult<ReadonlyArray<MenuSummary>>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

export const MenuSwitcher = ({
  menuId,
  title,
  menu: current,
  menus,
  fallbackFocusRef,
}: MenuSwitcherProps) => {
  const [choosing, setChoosing] = useState(false);
  const close = () => {
    setChoosing(false);
  };

  return (
    <>
      <DialogTrigger
        variant="ghost"
        aria-haspopup="dialog"
        className="h-auto min-h-11 max-w-full justify-start px-0 text-left text-2xl font-semibold whitespace-normal"
        onClick={() => {
          setChoosing(true);
        }}
      >
        {current === undefined ? title : formatShortDateRange(current)}
        <ChevronDown aria-hidden className="size-5 shrink-0" />
      </DialogTrigger>
      {/* A dialog with its heading cannot be inside the heading that holds the button. */}
      {choosing &&
        createPortal(
          <Dialog
            title="Choose a menu"
            placement="bottom"
            busy={false}
            fallbackFocusRef={fallbackFocusRef}
            onCancel={close}
          >
            <QueryContent query={menus} name="menus">
              {(loaded) => (
                <ul className="max-h-[50dvh] divide-y overflow-y-auto overscroll-contain border-y">
                  {loaded.map((menu) => (
                    <li key={menu.id}>
                      <Link
                        to={`/shopping/${menu.id}`}
                        aria-current={menu.id === menuId ? 'page' : undefined}
                        className="flex min-h-14 items-center justify-between gap-3 px-1 py-2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground aria-[current=page]:font-bold"
                        onClick={close}
                      >
                        {formatDateRange(menu)}
                        {menu.id === menuId && <Check aria-hidden className="size-5 shrink-0" />}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </QueryContent>
            <div className="flex justify-end">
              <Button type="button" variant="outline" onClick={close}>
                Cancel
              </Button>
            </div>
          </Dialog>,
          document.body,
        )}
    </>
  );
};
