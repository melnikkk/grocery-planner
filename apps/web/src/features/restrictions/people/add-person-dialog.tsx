import { Dialog } from '@/shared/ui/dialog';
import { NameForm } from '@/shared/ui/name-form';
import { useAddPerson } from '../mutations';
import type { RestrictionDialogProps } from '../restriction-dialog-props';

export const AddPersonDialog = ({ fallbackFocusRef, onDone, onCancel }: RestrictionDialogProps) => {
  const { mutateAsync, isPending } = useAddPerson();

  return (
    <Dialog
      title="Add a person without the app"
      placement="bottom"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <NameForm
        failureMessages={{}}
        save={mutateAsync}
        onSaved={({ name }) => {
          onDone(`${name} was added`);
        }}
        onCancel={onCancel}
      />
    </Dialog>
  );
};
