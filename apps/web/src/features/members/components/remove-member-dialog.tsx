import type { Member } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { useRemoveMember } from '../queries';

interface RemoveMemberDialogProps {
  member: Member;
  isYou: boolean;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onRemoved: () => void;
  onCancel: () => void;
}

export const RemoveMemberDialog = ({
  member,
  isYou,
  fallbackFocusRef,
  onRemoved,
  onCancel,
}: RemoveMemberDialogProps) => {
  const { mutateAsync } = useRemoveMember();

  return (
    <ConfirmDialog
      title={isYou ? 'Remove yourself?' : `Remove ${member.displayName}?`}
      description={
        isYou
          ? 'You will be signed out and lose access to this household. Another member can add you again.'
          : 'They will lose access to this household at once. You can add them again later.'
      }
      confirmLabel="Remove"
      failureMessage={() => 'Not removed. Check your connection and try again.'}
      fallbackFocusRef={fallbackFocusRef}
      action={() => mutateAsync(member.id)}
      onDone={onRemoved}
      onCancel={onCancel}
    />
  );
};
