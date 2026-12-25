import type { ListLine, Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { buttonVariants } from '@/shared/ui/button';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { groupLines } from '../group-lines';
import { useListWithChanges } from '../queries';
import { isAtHome } from '../line-changes';
import { useGroupFilter } from '../use-group-filter';
import { AddExtraDialog } from './add-extra-dialog';
import { ExtraDialog } from './extra-dialog';
import { GroupFilter } from './group-filter';
import { GroupProgress } from './group-progress';
import { LineRow } from './line-row';
import { ListSection } from './list-section';
import { MenuLineDialog } from './menu-line-dialog';

interface ShoppingListProps {
  menuId: string;
  // The menu is over, so its list no longer follows it.
  ended: boolean;
  stores: UseQueryResult<ReadonlyArray<Store>>;
  dishesPath: string;
}

export const ShoppingList = ({ menuId, ended, stores, dishesPath }: ShoppingListProps) => {
  const { lines: shown, unsaved, refusedMoves } = useListWithChanges(menuId);
  const listRef = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState(false);
  const [opened, setOpened] = useState<ListLine>();
  const { announce, liveRegion } = useAnnouncer();
  const { chosen, chips, visible } = useGroupFilter(shown);
  const atHome = visible.filter(isAtHome);
  // A removed line stays as it was opened, so that a live update does not close its dialog.
  const current = shown.find(({ id }) => id === opened?.id) ?? opened;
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
      unsavedEdits={unsaved.get(line.id)}
      isMoveRefused={refusedMoves.has(line.id)}
      fallbackFocusRef={listRef}
      announce={announce}
      onMore={() => {
        setOpened(line);
      }}
    />
  );

  return (
    <div ref={listRef} tabIndex={-1} className="space-y-4">
      {ended && <p>This menu has ended, so its list no longer updates</p>}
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
      {shown.length > 0 && <GroupFilter groups={chips} chosen={chosen} />}
      {shown.length > 0 && visible.length === 0 && (
        <p className="text-muted-foreground">This group has no lines.</p>
      )}
      {groupLines(visible.filter((line) => !isAtHome(line))).map((group) => (
        <ListSection
          key={group.key}
          title={group.title}
          progress={<GroupProgress taken={group.taken} total={group.lines.length} />}
        >
          {group.lines.map(toRow)}
        </ListSection>
      ))}
      {atHome.length > 0 && <ListSection title="Already at home">{atHome.map(toRow)}</ListSection>}
      {liveRegion}
      {adding && <AddExtraDialog stores={stores} {...dialogProps} />}
      {current?.kind === 'menu' && (
        <MenuLineDialog line={current} stores={stores} {...dialogProps} />
      )}
      {current?.kind === 'extra' && <ExtraDialog line={current} stores={stores} {...dialogProps} />}
    </div>
  );
};
