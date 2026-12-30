import type { Member } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { useRemoveMember } from '../mutations';

interface RemoveMemberDialogProps {
  member: Member;
  isYou: boolean;
  householdName: string;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onRemoved: () => void;
  onCancel: () => void;
}

export const RemoveMemberDialog = ({
  member,
  isYou,
  householdName,
  fallbackFocusRef,
  onRemoved,
  onCancel,
}: RemoveMemberDialogProps) => {
  const { mutateAsync } = useRemoveMember();

  const wording = isYou
    ? {
        title: `Leave ${householdName}?`,
        description:
          'You will be signed out and no longer see its menus, recipes or lists. Your allergies and dislikes will be removed. Another member can add you again later.',
        confirmLabel: 'Leave',
        failure: 'You have not left. Check your connection and try again.',
      }
    : {
        title: `Remove ${member.displayName}?`,
        description:
          'They will lose access to this household at once, and their allergies and dislikes will be removed. You can add them again later.',
        confirmLabel: 'Remove',
        failure: 'Not removed. Check your connection and try again.',
      };

  return (
    <ConfirmDialog
      title={wording.title}
      description={wording.description}
      confirmLabel={wording.confirmLabel}
      failureMessage={() => wording.failure}
      fallbackFocusRef={fallbackFocusRef}
      action={() => mutateAsync(member.id)}
      onDone={onRemoved}
      onCancel={onCancel}
    />
  );
};
