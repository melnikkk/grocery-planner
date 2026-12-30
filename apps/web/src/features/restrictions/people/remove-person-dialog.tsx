import type { Person } from '@grocery-planner/shared';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { useRemovePerson } from '../mutations';
import type { RestrictionDialogProps } from '../restriction-dialog-props';

export const RemovePersonDialog = ({
  person,
  fallbackFocusRef,
  onDone,
  onCancel,
}: RestrictionDialogProps & { person: Person }) => {
  const { mutateAsync } = useRemovePerson();

  return (
    <ConfirmDialog
      title={`Remove ${person.name}?`}
      description="Their allergies and dislikes will be removed too."
      confirmLabel="Remove"
      failureMessage={() => 'Not removed. Check your connection and try again.'}
      fallbackFocusRef={fallbackFocusRef}
      action={() => mutateAsync(person.id)}
      onDone={() => {
        onDone(`${person.name} was removed`);
      }}
      onCancel={onCancel}
    />
  );
};
