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
import { useAddMember } from '../queries';

interface AddMemberFormProps {
  onAdded: (member: Member) => void;
}

export const AddMemberForm = ({ onAdded }: AddMemberFormProps) => {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<AddMemberRequest>({
    resolver: zodResolver(addMemberRequestSchema),
    defaultValues: { email: '' },
  });
  const { mutate, isPending } = useAddMember();

  const submit = handleSubmit((values) => {
    mutate(values, {
      onSuccess: (member) => {
        reset();
        onAdded(member);
      },
      onError: (error) => {
        const message = saveFailureMessage(error, {
          EMAIL_ALREADY_USED: 'This email already belongs to a member of a household.',
        });
        setError('email', { message }, { shouldFocus: true });
      },
    });
  });

  return (
    <form noValidate className="space-y-3" onSubmit={(event) => void submit(event)}>
      <Field
        label="Add a person by email"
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
            readOnly={isPending}
            {...control}
            {...register('email')}
          />
        )}
      </Field>
      <Button type="submit" disabled={isPending}>
        Add person
      </Button>
    </form>
  );
};
