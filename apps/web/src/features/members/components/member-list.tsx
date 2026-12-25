import type { MeResponse, Member } from '@grocery-planner/shared';
import { useState, type RefObject } from 'react';
import { OpenRow } from '@/shared/ui/open-row';
import { MemberSheet } from './member-sheet';
import { MemberSummary } from './member-summary';
import { RemoveMemberDialog } from './remove-member-dialog';

interface MemberListProps {
  me: MeResponse;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onRemoved: (member: Member) => void;
}

export const MemberList = ({ me, headingRef, onRemoved }: MemberListProps) => {
  const [open, setOpen] = useState<{ kind: 'sheet' | 'remove'; id: string }>();

  const selected = me.members.find((member) => member.id === open?.id);
  const canRemove = me.members.length > 1;
  const isYou = (member: Member): boolean => member.email === me.user.email;
  const close = (): void => {
    setOpen(undefined);
  };

  return (
    <>
      <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold">
        People
      </h2>
      <ul className="divide-y border-y">
        {me.members.map((member) =>
          canRemove ? (
            <OpenRow
              key={member.id}
              onOpen={() => {
                setOpen({ kind: 'sheet', id: member.id });
              }}
            >
              <MemberSummary member={member} isYou={isYou(member)} />
            </OpenRow>
          ) : (
            <li key={member.id} className="min-h-16 py-2 break-words">
              <MemberSummary member={member} isYou={isYou(member)} />
            </li>
          ),
        )}
      </ul>
      {!canRemove && (
        <p className="text-sm text-muted-foreground">The last member cannot be removed.</p>
      )}
      {open?.kind === 'sheet' && selected !== undefined && (
        <MemberSheet
          member={selected}
          isYou={isYou(selected)}
          fallbackFocusRef={headingRef}
          onRemove={() => {
            setOpen({ kind: 'remove', id: selected.id });
          }}
          onCancel={close}
        />
      )}
      {open?.kind === 'remove' && selected !== undefined && (
        <RemoveMemberDialog
          key={selected.id}
          member={selected}
          isYou={isYou(selected)}
          householdName={me.household.name}
          fallbackFocusRef={headingRef}
          onRemoved={() => {
            close();
            onRemoved(selected);
          }}
          onCancel={close}
        />
      )}
    </>
  );
};
