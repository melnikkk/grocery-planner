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
  const { mutateAsync, isPending, isError } = useRemoveMember();

  // The refreshed list can unmount this dialog first, which would skip callbacks passed to mutate.
  const remove = async (): Promise<void> => {
    try {
      await mutateAsync(member.id);
    } catch {
      return;
    }
    onRemoved();
  };

  return (
    <ConfirmDialog
      title={isYou ? 'Remove yourself?' : `Remove ${member.displayName}?`}
      description={
        isYou
          ? 'You will be signed out and lose access to this household. Another member can add you again.'
          : 'They will lose access to this household at once. You can add them again later.'
      }
      confirmLabel="Remove"
      busy={isPending}
      error={isError ? 'Not removed. Check your connection and try again.' : undefined}
      fallbackFocusRef={fallbackFocusRef}
      onConfirm={() => void remove()}
      onCancel={onCancel}
    />
  );
};
