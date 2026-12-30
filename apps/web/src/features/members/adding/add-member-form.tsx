import {
  addMemberRequestSchema,
  type AddMemberRequest,
  type Member,
} from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';

interface AddMemberFormProps {
  save: (input: AddMemberRequest) => Promise<Member>;
  onSaved: (member: Member) => void;
  onCancel: () => void;
}

export const AddMemberForm = ({ save, onSaved, onCancel }: AddMemberFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AddMemberRequest>({
    resolver: zodResolver(addMemberRequestSchema),
    defaultValues: { email: '' },
  });

  const submit = handleSubmit(async (input) => {
    try {
      onSaved(await save(input));
    } catch (error) {
      const message = saveFailureMessage(error, {
        EMAIL_ALREADY_USED: 'This email already belongs to a member of a household.',
      });
      setError('email', { message }, { shouldFocus: true });
    }
  });

  return (
    <form noValidate className="space-y-3" onSubmit={(event) => void submit(event)}>
      <Field
        label="Email"
        hint="They sign in with the Google account for this email."
        error={errors.email?.message}
      >
        {(control) => (
          <Input
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            readOnly={isSubmitting}
            {...control}
            {...register('email')}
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
