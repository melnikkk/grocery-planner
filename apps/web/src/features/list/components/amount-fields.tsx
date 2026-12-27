import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Select } from '@/shared/ui/select';
import { UnitOptions } from '@/shared/ui/unit-options';
import type { AmountFormValues } from '../amount-form-values';

interface AmountFieldsProps {
  register: UseFormRegister<AmountFormValues>;
  errors: FieldErrors<AmountFormValues>;
}

export const AmountFields = ({ register, errors }: AmountFieldsProps) => (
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
);
