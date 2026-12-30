import type { MenuSummary } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { Link } from 'react-router';
import { ActionsSheet } from '@/shared/ui/actions-sheet';
import { buttonVariants } from '@/shared/ui/button';
import { formatDateRange } from '../calendar-days';
import { DeleteMenuDialog } from './delete-menu-dialog';

interface MenuActionsProps {
  menu: MenuSummary;
  remove: () => Promise<void>;
  onRemoved: () => void;
  onClose: () => void;
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

export const MenuActions = ({
  menu,
  remove,
  onRemoved,
  onClose,
  fallbackFocusRef,
}: MenuActionsProps) => (
  <ActionsSheet
    title={formatDateRange(menu)}
    confirmation={
      <DeleteMenuDialog
        menu={menu}
        remove={remove}
        onRemoved={onRemoved}
        onCancel={onClose}
        fallbackFocusRef={fallbackFocusRef}
      />
    }
    fallbackFocusRef={fallbackFocusRef}
    onClose={onClose}
  >
    <Link to={`/shopping/${menu.id}`} className={buttonVariants({ variant: 'outline' })}>
      Open shopping list
    </Link>
    <Link to={`/menus/${menu.id}/edit`} className={buttonVariants({ variant: 'outline' })}>
      Change dates
    </Link>
    <Link to={`/menus/${menu.id}/copy`} className={buttonVariants({ variant: 'outline' })}>
      Copy menu
    </Link>
  </ActionsSheet>
);
