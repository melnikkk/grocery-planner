import type { ListLine, Product, Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { buttonVariants } from '@/shared/ui/button';
import { cn } from '@/shared/ui/utils';
import { useListWithChanges } from '../use-line-changes';
import { isTaken, linesToCheck } from '../line-changes';
import { useGroupFilter } from '../filter/use-group-filter';
import { AddField } from '../adding/add-field';
import { AtHomeSection } from '../at-home/at-home-section';
import { BuyOftenButton } from '../adding/buy-often-button';
import { FilterNote } from '../filter/filter-note';
import { GroupFilter } from '../filter/group-filter';
import { GroupProgress } from '../filter/group-progress';
import { LineRow } from '../lines/line-row';
import { ListSection } from '../filter/list-section';
import { OneOffDialog } from '../editing/one-off-dialog';
import { ProductLineDialog, type SetBuyOften } from '../editing/product-line-dialog';
import { UsualStoreOffer, type SetUsualStore } from '../editing/usual-store-offer';

interface ShoppingListProps {
  menuId: string;
  // The menu is over, so its list no longer follows it.
  ended: boolean;
  stores: UseQueryResult<ReadonlyArray<Store>>;
  dishesPath: string;
  products: UseQueryResult<ReadonlyArray<Product>>;
  setUsualStore: SetUsualStore;
  setBuyOften: SetBuyOften;
}

export const ShoppingList = ({
  menuId,
  ended,
  stores,
  dishesPath,
  products,
  setUsualStore,
  setBuyOften,
}: ShoppingListProps) => {
  const { lines: shown, unsaved, refusedMoves } = useListWithChanges(menuId);
  const listRef = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<ListLine>();
  // The line this member moved last.
  const [movedId, setMovedId] = useState<string>();
  const { search } = useLocation();
  const { announce, liveRegion } = useAnnouncer();
  const { chosen, chips, groups, atHome, note } = useGroupFilter(shown);
  // Checking is for before the trip, which the first tick starts.
  const canCheck = !shown.some(isTaken) && linesToCheck(shown).length > 0;
  // A removed line stays as it was opened, so that a live update does not close its dialog.
  // So does a line that is no longer of the same kind, as a one-off item saved to Products.
  const found = shown.find(({ id }) => id === opened?.id);
  const current = found !== undefined && found.kind === opened?.kind ? found : opened;
  const moved = shown.find(({ id }) => id === movedId);
  // A move that was returned, refused or made permanent leaves nothing to offer.
  const offer =
    moved?.kind === 'product' && moved.group.kind === 'store' && moved.movedFrom !== null
      ? { line: moved, store: moved.group.store }
      : undefined;
  const dialogProps = {
    menuId,
    fallbackFocusRef: listRef,
    announce,
    onClose: () => {
      setOpened(undefined);
    },
    onMoved: setMovedId,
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
    // The scroll margins keep a focused line clear of the filter above and the bar below.
    <div
      ref={listRef}
      tabIndex={-1}
      className="flex grow flex-col gap-3 [&_section_:is(button,input)]:scroll-mt-28 [&_section_:is(button,input)]:scroll-mb-48"
    >
      {ended && <p>This menu has ended, so its list no longer updates</p>}
      {shown.length === 0 && (
        <p className="text-muted-foreground">
          The list is empty. It fills from the menu’s dishes, and you can add anything else below.
        </p>
      )}
      {shown.length === 0 && (
        <Link to={dishesPath} className={cn(buttonVariants({ variant: 'outline' }), 'self-start')}>
          Go to the dishes
        </Link>
      )}
      <div className="flex flex-wrap gap-3">
        {canCheck && (
          <Link
            to={{ pathname: `/shopping/${menuId}/at-home`, search }}
            className={buttonVariants({ variant: 'outline' })}
          >
            Check what’s at home
          </Link>
        )}
        <BuyOftenButton
          menuId={menuId}
          lines={shown}
          stores={stores.data ?? []}
          products={products}
          viewed={chosen}
          fallbackFocusRef={listRef}
          announce={announce}
        />
      </div>
      {shown.length > 0 && <GroupFilter chips={chips} chosen={chosen} />}
      {shown.length > 0 && <FilterNote note={note} />}
      {groups.map((group) => (
        <ListSection
          key={group.key}
          title={group.title}
          progress={<GroupProgress taken={group.taken} total={group.lines.length} />}
        >
          {group.lines.map(toRow)}
        </ListSection>
      ))}
      {atHome.length > 0 && (
        <AtHomeSection
          lines={atHome}
          hasFailure={atHome.some(({ id }) => unsaved.has(id) || refusedMoves.has(id))}
        >
          {atHome.map(toRow)}
        </AtHomeSection>
      )}
      {liveRegion}
      <div className="sticky bottom-(--tab-bar-height) -mx-6 mt-auto border-t bg-card">
        {offer !== undefined && (
          <UsualStoreOffer
            key={`${offer.line.id} ${offer.store.id}`}
            {...offer}
            fallbackFocusRef={listRef}
            announce={announce}
            setUsualStore={setUsualStore}
            onDone={() => {
              setMovedId(undefined);
            }}
          />
        )}
        <AddField
          key={menuId}
          menuId={menuId}
          lines={shown}
          stores={stores.data ?? []}
          products={products}
          viewed={chosen}
          announce={announce}
        />
      </div>
      {current?.kind === 'product' && (
        <ProductLineDialog
          line={current}
          stores={stores}
          products={products}
          setBuyOften={setBuyOften}
          {...dialogProps}
        />
      )}
      {current?.kind === 'one_off' && (
        <OneOffDialog line={current} stores={stores} {...dialogProps} />
      )}
    </div>
  );
};
