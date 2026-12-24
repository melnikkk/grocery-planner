import {
  addMemberRequestSchema,
  type AddMemberRequest,
  type Member,
} from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { ApiClientError } from '@/shared/api/api-client-error';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { useAddMember } from '../queries';

const failureMessage = (error: unknown): string =>
  error instanceof ApiClientError && error.code === 'EMAIL_ALREADY_USED'
    ? 'This email already belongs to a member of a household.'
    : 'Not saved. Check your connection and try again.';

interface AddMemberFormProps {
  onAdded: (member: Member) => void;
}

export const AddMemberForm = ({ onAdded }: AddMemberFormProps) => {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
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
        setError('email', { message: failureMessage(error) }, { shouldFocus: true });
      },
    });
  });

  const message = errors.email?.message;
  return (
    <form noValidate className="space-y-3" onSubmit={(event) => void submit(event)}>
      <label htmlFor={inputId} className="block font-medium">
        Add a person by email
      </label>
      <p id={hintId} className="text-sm text-muted-foreground">
        They sign in with the Google account for this email.
      </p>
      <Input
        id={inputId}
        type="email"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        readOnly={isPending}
        aria-invalid={message !== undefined}
        aria-describedby={message === undefined ? hintId : `${hintId} ${errorId}`}
        {...register('email')}
      />
      {message !== undefined && (
        <p id={errorId} role="alert" className="text-sm">
          {message}
        </p>
      )}
      <Button type="submit" disabled={isPending}>
        Add person
      </Button>
    </form>
  );
};
