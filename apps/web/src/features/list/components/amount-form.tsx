import type { Quantity } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';
import type { amountFormSchema, AmountFormValues } from '../amount-form-values';
import { saveFailureMessages } from '../save-failure-messages';
import { AmountFields } from './amount-fields';

interface AmountFormProps<Result> {
  initialValues: AmountFormValues;
  schema: typeof amountFormSchema;
  submitLabel?: string;
  intro?: ReactNode;
  // Offers to save no amount at all.
  resetLabel?: string;
  // What saving the typed amount will lead to.
  preview?: (quantity: Quantity) => ReactNode;
  save: (quantity: Quantity | null) => Promise<Result>;
  onSaved: (saved: Result) => void;
  onCancel: () => void;
}

export const AmountForm = <Result,>({
  initialValues,
  schema,
  submitLabel = 'Save',
  intro,
  resetLabel,
  preview,
  save,
  onSaved,
  onCancel,
}: AmountFormProps<Result>) => {
  const {
    control,
    register,
    handleSubmit,
    setError,
    setFocus,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<AmountFormValues, unknown, Quantity | null>({
    resolver: zodResolver(schema),
    defaultValues: initialValues,
  });
  const typed = schema.safeParse(useWatch({ control }));

  useEffect(() => {
    setFocus('amount');
  }, [setFocus]);

  const send = async (quantity: Quantity | null): Promise<void> => {
    let saved: Result;
    try {
      saved = await save(quantity);
    } catch (error) {
      setError('root', { message: saveFailureMessage(error, saveFailureMessages) });
      return;
    }
    onSaved(saved);
  };
  const submit = handleSubmit(send);

  return (
    <form noValidate className="space-y-5" onSubmit={(event) => void submit(event)}>
      {intro}
      <AmountFields register={register} errors={errors} />
      {preview !== undefined && (
        <div aria-live="polite" className="break-words">
          {typed.success && typed.data !== null && preview(typed.data)}
        </div>
      )}
      {resetLabel !== undefined && (
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting}
          onClick={() => {
            clearErrors();
            void send(null);
          }}
        >
          {resetLabel}
        </Button>
      )}
      {errors.root !== undefined && <ErrorMessage>{errors.root.message}</ErrorMessage>}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
};
