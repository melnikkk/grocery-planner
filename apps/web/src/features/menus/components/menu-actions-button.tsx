import type { MenuSummary } from '@grocery-planner/shared';
import { useState, type RefObject } from 'react';
import { MoreButton } from '@/shared/ui/more-button';
import { formatDateRange } from '../calendar-days';
import { MenuActions } from './menu-actions';

interface MenuActionsButtonProps {
  menu: MenuSummary;
  remove: () => Promise<void>;
  onRemoved: () => void;
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

export const MenuActionsButton = (props: MenuActionsButtonProps) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <MoreButton
        label={`More actions for ${formatDateRange(props.menu)}`}
        onOpen={() => {
          setOpen(true);
        }}
      />
      {open && (
        <MenuActions
          {...props}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
};
