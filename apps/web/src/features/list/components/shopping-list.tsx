import type { ListLine, Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { buttonVariants } from '@/shared/ui/button';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { groupLines } from '../group-lines';
import { useListWithChanges } from '../queries';
import { isAtHome } from '../status-changes';
import { AddExtraDialog } from './add-extra-dialog';
import { ExtraDialog } from './extra-dialog';
import { LineRow } from './line-row';
import { ListSection } from './list-section';
import { MenuLineDialog } from './menu-line-dialog';

interface ShoppingListProps {
  menuId: string;
  stores: UseQueryResult<ReadonlyArray<Store>>;
  dishesPath: string;
}

export const ShoppingList = ({ menuId, stores, dishesPath }: ShoppingListProps) => {
  const { lines: shown, unsaved } = useListWithChanges(menuId);
  const listRef = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState(false);
  // The line as it was opened, so that a live update does not close its dialog.
  const [opened, setOpened] = useState<ListLine>();
  const { announce, liveRegion } = useAnnouncer();
  const atHome = shown.filter(isAtHome);
  const dialogProps = {
    menuId,
    fallbackFocusRef: listRef,
    announce,
    onClose: () => {
      setAdding(false);
      setOpened(undefined);
    },
  };

  const toRow = (line: ListLine) => (
    <LineRow
      key={line.id}
      menuId={menuId}
      line={line}
      unsavedStatus={unsaved.get(line.id)}
      fallbackFocusRef={listRef}
      announce={announce}
      onMore={() => {
        setOpened(line);
      }}
    />
  );

  return (
    <div ref={listRef} tabIndex={-1} className="space-y-4">
      {shown.length === 0 && (
        <p className="text-muted-foreground">
          The list is empty. It fills from the menu’s dishes, and you can add extras.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <DialogTrigger
          onClick={() => {
            setAdding(true);
          }}
        >
          Add extra
        </DialogTrigger>
        {shown.length === 0 && (
          <Link to={dishesPath} className={buttonVariants({ variant: 'outline' })}>
            Go to the dishes
          </Link>
        )}
      </div>
      {groupLines(shown.filter((line) => !isAtHome(line))).map((group) => (
        <ListSection key={group.key} title={group.title}>
          {group.lines.map(toRow)}
        </ListSection>
      ))}
      {atHome.length > 0 && <ListSection title="Already at home">{atHome.map(toRow)}</ListSection>}
      {liveRegion}
      {adding && <AddExtraDialog stores={stores} {...dialogProps} />}
      {opened?.kind === 'menu' && <MenuLineDialog line={opened} {...dialogProps} />}
      {opened?.kind === 'extra' && <ExtraDialog line={opened} stores={stores} {...dialogProps} />}
    </div>
  );
};
