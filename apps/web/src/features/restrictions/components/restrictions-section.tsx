import type { Person } from '@grocery-planner/shared';
import { useRef, useState } from 'react';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { AddRow } from '@/shared/ui/add-row';
import { QueryContent } from '@/shared/ui/query-content';
import { useEaters } from '../queries';
import { AddPersonDialog } from '../people/add-person-dialog';
import { EaterRestrictions } from '../editing/eater-restrictions';
import { EditPersonDialog } from '../people/edit-person-dialog';
import { RemovePersonDialog } from '../people/remove-person-dialog';

type OpenDialog = { kind: 'add' } | { kind: 'edit' | 'remove'; person: Person };

export const RestrictionsSection = () => {
  const eaters = useEaters();
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The edited person is kept as they were, so that the typed name survives when someone else
  // removes them.
  const [open, setOpen] = useState<OpenDialog>();
  const removing =
    open?.kind === 'remove' ? eaters.data?.find(({ id }) => id === open.person.id) : undefined;
  const { announce, liveRegion } = useAnnouncer();
  const close = (): void => {
    setOpen(undefined);
  };
  const dialogProps = {
    fallbackFocusRef: headingRef,
    onCancel: close,
    onDone: (announcement: string): void => {
      close();
      announce(announcement);
    },
  };

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold">
          Allergies and dislikes
        </h1>
        <p className="text-muted-foreground">What each person cannot or does not want to eat.</p>
        <p className="text-sm text-muted-foreground">
          Recipes, menus and shopping lists warn about these products. One-off items on a list are
          only text, so they are not checked.
        </p>
      </div>
      <QueryContent query={eaters} name="people">
        {(loaded) =>
          loaded.map((eater) => (
            <EaterRestrictions
              key={eater.id}
              eater={eater}
              fallbackFocusRef={headingRef}
              announce={announce}
              onEdit={() => {
                setOpen({ kind: 'edit', person: eater });
              }}
            />
          ))
        }
      </QueryContent>
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Someone who does not use the app, such as a child, can be added with just a name.
        </p>
        <AddRow
          label="Add a person without the app"
          onOpen={() => {
            setOpen({ kind: 'add' });
          }}
        />
      </div>
      {open?.kind === 'add' && <AddPersonDialog {...dialogProps} />}
      {open?.kind === 'edit' && (
        <EditPersonDialog
          person={open.person}
          onRemove={() => {
            setOpen({ kind: 'remove', person: open.person });
          }}
          {...dialogProps}
        />
      )}
      {removing !== undefined && <RemovePersonDialog person={removing} {...dialogProps} />}
      {liveRegion}
    </section>
  );
};
