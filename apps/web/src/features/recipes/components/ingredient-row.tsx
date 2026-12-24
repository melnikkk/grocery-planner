import { X } from 'lucide-react';
import { useId } from 'react';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Select } from '@/shared/ui/select';
import { UnitOptions } from '@/shared/ui/unit-options';
import type { RecipeFormValues } from '../recipe-form-values';

interface IngredientRowProps {
  index: number;
  name: string;
  errors: FieldErrors<RecipeFormValues>;
  register: UseFormRegister<RecipeFormValues>;
  onRemove: () => void;
}

export const IngredientRow = ({ index, name, errors, register, onRemove }: IngredientRowProps) => {
  const nameId = useId();
  const rowErrors = errors.ingredients?.[index];
  const quantityErrors = rowErrors?.quantity;

  return (
    <li className="py-3">
      <fieldset aria-labelledby={nameId} className="min-w-0 space-y-3">
        <div className="flex items-center gap-2">
          <p id={nameId} className="min-w-0 flex-1 font-medium break-words">
            {name}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${name}`}
            onClick={onRemove}
          >
            <X aria-hidden className="size-5" />
          </Button>
        </div>
        {rowErrors?.productId !== undefined && (
          <p className="text-sm">{rowErrors.productId.message}</p>
        )}
        <div className="grid grid-cols-2 items-start gap-3">
          <Field label="Amount" error={quantityErrors?.amount?.message}>
            {(control) => (
              <Input
                inputMode="decimal"
                autoComplete="off"
                {...control}
                {...register(`ingredients.${index}.quantity.amount`)}
              />
            )}
          </Field>
          <Field label="Unit" error={quantityErrors?.unit?.message}>
            {(control) => (
              <Select {...control} {...register(`ingredients.${index}.quantity.unit`)}>
                <UnitOptions />
              </Select>
            )}
          </Field>
        </div>
      </fieldset>
    </li>
  );
};
