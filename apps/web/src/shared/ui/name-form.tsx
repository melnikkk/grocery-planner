import { nameSchema } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from './button';
import { Field } from './field';
import { Input } from './input';

const namedSchema = z.object({ name: nameSchema });

type Named = z.infer<typeof namedSchema>;

interface NameFormProps<Saved> {
  initialName?: string;
  failureMessages: Readonly<Record<string, string>>;
  save: (input: Named) => Promise<Saved>;
  onSaved: (saved: Saved) => void;
  onCancel: () => void;
}

// Adds or renames something that has only a name.
export const NameForm = <Saved,>({
  initialName = '',
  failureMessages,
  save,
  onSaved,
  onCancel,
}: NameFormProps<Saved>) => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Named>({
    resolver: zodResolver(namedSchema),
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
      const message = saveFailureMessage(error, failureMessages);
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
