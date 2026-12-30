import type { Member } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { Dialog } from '@/shared/ui/dialog';
import { useAddMember } from '../mutations';
import { AddMemberForm } from './add-member-form';

interface AddMemberDialogProps {
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onAdded: (member: Member) => void;
  onCancel: () => void;
}

export const AddMemberDialog = ({ fallbackFocusRef, onAdded, onCancel }: AddMemberDialogProps) => {
  const { mutateAsync, isPending } = useAddMember();

  return (
    <Dialog
      title="Add a person"
      placement="bottom"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <AddMemberForm save={mutateAsync} onSaved={onAdded} onCancel={onCancel} />
    </Dialog>
  );
};
