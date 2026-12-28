import { groupKeyOf, type OneOffInput, type Store } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Select } from '@/shared/ui/select';
import { UnitOptions } from '@/shared/ui/unit-options';
import { oneOffFormSchema, type OneOffFormValues } from '../one-off-form-values';
import { groupTitle } from '../group-lines';
import { choosableGroups } from '../group-targets';
import { saveFailureMessages } from '../save-failure-messages';

interface OneOffFormProps {
  initialValues: OneOffFormValues;
  stores: ReadonlyArray<Store>;
  save: (input: OneOffInput) => Promise<unknown>;
  onSaved: (name: string) => void;
  onCancel: () => void;
}

export const OneOffForm = ({ initialValues, stores, save, onSaved, onCancel }: OneOffFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<OneOffFormValues, unknown, OneOffInput>({
    resolver: zodResolver(oneOffFormSchema),
    defaultValues: initialValues,
  });

  useEffect(() => {
    setFocus('name');
  }, [setFocus]);

  const submit = handleSubmit(async (input) => {
    try {
      await save(input);
    } catch (error) {
      setError('root', { message: saveFailureMessage(error, saveFailureMessages) });
      return;
    }
    onSaved(input.name);
  });

  return (
    <form noValidate className="space-y-5" onSubmit={(event) => void submit(event)}>
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input autoComplete="off" required {...control} {...register('name')} />}
      </Field>
      <div className="grid grid-cols-2 items-start gap-3">
        <Field label="Amount" error={errors.quantity?.amount?.message}>
          {(control) => (
            <Input
              inputMode="decimal"
              autoComplete="off"
              {...control}
              {...register('quantity.amount')}
            />
          )}
        </Field>
        <Field label="Unit" error={errors.quantity?.unit?.message}>
          {(control) => (
            <Select {...control} {...register('quantity.unit')}>
              <UnitOptions />
            </Select>
          )}
        </Field>
      </div>
      <Field label="Store" error={errors.group?.message}>
        {(control) => (
          <Select {...control} {...register('group')}>
            {choosableGroups(stores).map((group) => (
              <option key={groupKeyOf(group)} value={groupKeyOf(group)}>
                {groupTitle(group)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {errors.root !== undefined && <ErrorMessage>{errors.root.message}</ErrorMessage>}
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
