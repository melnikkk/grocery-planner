import { groupKeyOf, type OneOffInput, type Store } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Select } from '@/shared/ui/select';
import { UnitOptions } from '@/shared/ui/unit-options';
import { extraFormSchema, type ExtraFormValues } from '../extra-form-values';
import { groupTitle } from '../group-lines';
import { extraGroups } from '../group-targets';
import { saveFailureMessages } from '../save-failure-messages';

interface ExtraFormProps {
  initialValues: ExtraFormValues;
  stores: ReadonlyArray<Store>;
  save: (input: OneOffInput) => Promise<unknown>;
  onSaved: (name: string) => void;
  onCancel: () => void;
}

export const ExtraForm = ({ initialValues, stores, save, onSaved, onCancel }: ExtraFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ExtraFormValues, unknown, OneOffInput>({
    resolver: zodResolver(extraFormSchema),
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
            {extraGroups(stores).map((group) => (
              <option key={groupKeyOf(group)} value={groupKeyOf(group)}>
                {groupTitle(group)}
              </option>
            ))}
          </Select>
        )}
      </Field>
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
