import type { Person } from '@grocery-planner/shared';
import { Dialog } from '@/shared/ui/dialog';
import { NameForm } from '@/shared/ui/name-form';
import { SheetDangerAction } from '@/shared/ui/sheet-danger-action';
import { useUpdatePerson } from '../mutations';
import type { RestrictionDialogProps } from '../restriction-dialog-props';

export const EditPersonDialog = ({
  person,
  fallbackFocusRef,
  onDone,
  onCancel,
  onRemove,
}: RestrictionDialogProps & { person: Person; onRemove: () => void }) => {
  const { mutateAsync, isPending } = useUpdatePerson();

  return (
    <Dialog
      title={person.name}
      placement="bottom"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      <NameForm
        initialName={person.name}
        failureMessages={{ NOT_FOUND: 'Not saved. This person was removed.' }}
        save={({ name }) => mutateAsync({ id: person.id, name })}
        onSaved={({ name }) => {
          onDone(`${person.name} was renamed to ${name}`);
        }}
        onCancel={onCancel}
      />
      <SheetDangerAction disabled={isPending} onClick={onRemove}>
        Remove person
      </SheetDangerAction>
    </Dialog>
  );
};
