import { storeInputSchema, type Store, type StoreInput } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';

interface StoreFormProps {
  label: string;
  submitLabel: string;
  initialName?: string;
  save: (input: StoreInput) => Promise<Store>;
  onSaved: (store: Store) => void;
  onCancel?: () => void;
}

export const StoreForm = ({
  label,
  submitLabel,
  initialName = '',
  save,
  onSaved,
  onCancel,
}: StoreFormProps) => {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<StoreInput>({
    resolver: zodResolver(storeInputSchema),
    defaultValues: { name: initialName },
  });

  const submit = handleSubmit(async (input) => {
    try {
      const store = await save(input);
      reset();
      onSaved(store);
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
      <Field label={label} error={errors.name?.message}>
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
      <div className="flex gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {submitLabel}
        </Button>
        {onCancel !== undefined && (
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
};
