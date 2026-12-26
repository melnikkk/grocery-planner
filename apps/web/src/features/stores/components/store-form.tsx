import { storeInputSchema, type Store, type StoreInput } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';

interface StoreFormProps {
  initialName?: string;
  save: (input: StoreInput) => Promise<Store>;
  onSaved: (store: Store) => void;
  onCancel: () => void;
}

export const StoreForm = ({ initialName = '', save, onSaved, onCancel }: StoreFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<StoreInput>({
    resolver: zodResolver(storeInputSchema),
    defaultValues: { name: initialName },
  });

  const submit = handleSubmit(async (input) => {
    // Sending an unchanged name would undo a rename made by someone else in the meantime.
    if (input.name === initialName) {
      onCancel();
      return;
    }
    try {
      onSaved(await save(input));
    } catch (error) {
      const message = saveFailureMessage(error, {
        STORE_NAME_TAKEN: 'Another store already has this name.',
        NOT_FOUND: 'Not saved. This store was deleted.',
      });
      setError('name', { message }, { shouldFocus: true });
    }
  });

  return (
    <form noValidate className="space-y-3" onSubmit={(event) => void submit(event)}>
      <Field label="Name" error={errors.name?.message}>
        {(control) => (
          <Input
            autoComplete="off"
            required
            readOnly={isSubmitting}
            {...control}
            {...register('name')}
          />
        )}
      </Field>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          Save
        </Button>
      </div>
    </form>
  );
};
