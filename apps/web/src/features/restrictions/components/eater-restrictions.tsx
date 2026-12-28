import type { Eater } from '@grocery-planner/shared';
import { useId, useState, type RefObject } from 'react';
import { AddRow } from '@/shared/ui/add-row';
import { MoreButton } from '@/shared/ui/more-button';
import { OpenRow } from '@/shared/ui/open-row';
import { SpokenPause } from '@/shared/ui/spoken-pause';
import { typeNames } from '../type-names';
import { AddRestrictionDialog } from './add-restriction-dialog';
import { RestrictionSheet } from './restriction-sheet';

type OpenDialog = { kind: 'add' } | { kind: 'entry'; id: string };

interface EaterRestrictionsProps {
  eater: Eater;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  announce: (message: string) => void;
  onEdit: () => void;
}

export const EaterRestrictions = ({
  eater,
  fallbackFocusRef,
  announce,
  onEdit,
}: EaterRestrictionsProps) => {
  const titleId = useId();
  const [open, setOpen] = useState<OpenDialog>();
  // Someone else can remove the restriction that is open.
  const opened =
    open?.kind === 'entry' ? eater.restrictions.find(({ id }) => id === open.id) : undefined;
  const close = (): void => {
    setOpen(undefined);
  };
  const dialogProps = {
    eater,
    fallbackFocusRef,
    onCancel: close,
    onDone: (announcement: string): void => {
      close();
      announce(announcement);
    },
  };

  return (
    <section aria-labelledby={titleId}>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id={titleId} className="min-w-0 text-lg font-semibold break-words">
          {eater.name}
        </h2>
        {/* A member is named by their Google account and removed on the household's page. */}
        {eater.kind === 'person' && (
          <MoreButton label={`Edit or remove ${eater.name}`} onOpen={onEdit} />
        )}
      </div>
      <ul className="divide-y border-y empty:hidden">
        {eater.restrictions.map(({ id, product, type }) => (
          <OpenRow
            key={id}
            onOpen={() => {
              setOpen({ kind: 'entry', id });
            }}
          >
            <span className="block font-medium">{product.name}</span>
            <SpokenPause />
            <span className="block text-sm text-muted-foreground">{typeNames[type]}</span>
          </OpenRow>
        ))}
      </ul>
      <AddRow
        label={
          <>
            Add an allergy or dislike <span className="sr-only">for {eater.name}</span>
          </>
        }
        onOpen={() => {
          setOpen({ kind: 'add' });
        }}
      />
      {open?.kind === 'add' && <AddRestrictionDialog {...dialogProps} />}
      {opened !== undefined && <RestrictionSheet restriction={opened} {...dialogProps} />}
    </section>
  );
};
