import type { MeResponse, Member } from '@grocery-planner/shared';
import { X } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { RemoveMemberDialog } from './remove-member-dialog';

interface MemberListProps {
  me: MeResponse;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onRemoved: (member: Member) => void;
}

export const MemberList = ({ me, headingRef, onRemoved }: MemberListProps) => {
  const [selectedId, setSelectedId] = useState<string | undefined>();

  const selected = me.members.find((member) => member.id === selectedId);
  const canRemove = me.members.length > 1;
  const isYou = (member: Member): boolean => member.email === me.user.email;
  const deselect = (): void => {
    setSelectedId(undefined);
  };

  return (
    <>
      <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold">
        People
      </h2>
      <ul className="divide-y border-y">
        {me.members.map((member) => (
          <li key={member.id} className="flex min-h-16 items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="font-medium break-words">
                {member.displayName}
                {isYou(member) && ' (you)'}
              </p>
              {member.displayName !== member.email && (
                <p className="text-sm break-words text-muted-foreground">{member.email}</p>
              )}
            </div>
            {canRemove && (
              <DialogTrigger
                variant="ghost"
                size="icon"
                aria-label={`Remove ${member.displayName}`}
                onClick={() => {
                  setSelectedId(member.id);
                }}
              >
                <X aria-hidden className="size-5" />
              </DialogTrigger>
            )}
          </li>
        ))}
      </ul>
      {!canRemove && (
        <p className="text-sm text-muted-foreground">The last member cannot be removed.</p>
      )}
      {selected !== undefined && (
        <RemoveMemberDialog
          key={selected.id}
          member={selected}
          isYou={isYou(selected)}
          fallbackFocusRef={headingRef}
          onRemoved={() => {
            deselect();
            onRemoved(selected);
          }}
          onCancel={deselect}
        />
      )}
    </>
  );
};
