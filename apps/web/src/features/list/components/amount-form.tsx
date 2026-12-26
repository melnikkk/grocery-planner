import { type ProductLine, type Quantity } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Select } from '@/shared/ui/select';
import { UnitOptions } from '@/shared/ui/unit-options';
import { amountFormSchema, toAmountFormValues, type AmountFormValues } from '../amount-form-values';
import { calculatedText } from '../calculated-text';
import { saveFailureMessages } from '../save-failure-messages';

interface AmountFormProps {
  line: ProductLine;
  save: (quantity: Quantity | null) => Promise<unknown>;
  onSaved: () => void;
  onCancel: () => void;
}

export const AmountForm = ({ line, save, onSaved, onCancel }: AmountFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<AmountFormValues, unknown, Quantity | null>({
    resolver: zodResolver(amountFormSchema),
    defaultValues: toAmountFormValues(line),
  });
  const calculated = calculatedText(line);

  useEffect(() => {
    setFocus('amount');
  }, [setFocus]);

  const send = async (quantity: Quantity | null): Promise<void> => {
    try {
      await save(quantity);
    } catch (error) {
      setError('root', { message: saveFailureMessage(error, saveFailureMessages) });
      return;
    }
    onSaved();
  };
  const submit = handleSubmit(send);

  return (
    <form noValidate className="space-y-5" onSubmit={(event) => void submit(event)}>
      {calculated !== null && <p className="text-muted-foreground">The menu needs {calculated}.</p>}
      <div className="grid grid-cols-2 items-start gap-3">
        <Field label="Amount" error={errors.amount?.message}>
          {(control) => (
            <Input inputMode="decimal" autoComplete="off" {...control} {...register('amount')} />
          )}
        </Field>
        <Field label="Unit" error={errors.unit?.message}>
          {(control) => (
            <Select {...control} {...register('unit')}>
              <UnitOptions />
            </Select>
          )}
        </Field>
      </div>
      {line.customQuantity !== null && (
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting}
          onClick={() => {
            clearErrors();
            void send(null);
          }}
        >
          Use calculated amount
        </Button>
      )}
      {errors.root !== undefined && <p role="alert">{errors.root.message}</p>}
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
