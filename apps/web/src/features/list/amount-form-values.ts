import {
  quantitySchema,
  suggestedQuantity,
  units,
  type Need,
  type ProductLine,
  type Quantity,
  type Unit,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { toQuantity } from '@/shared/quantity';

const amountFormValuesSchema = z.object({
  amount: z.string().trim().min(1, 'Enter an amount'),
  unit: z.enum(units),
});

export type AmountFormValues = z.infer<typeof amountFormValuesSchema>;

export const amountFormSchema = amountFormValuesSchema
  .transform(toQuantity)
  .pipe(quantitySchema.nullable());

// An extra can be left without an amount.
export const optionalAmountFormSchema = amountFormValuesSchema
  .extend({ amount: z.string() })
  .transform(toQuantity)
  .pipe(quantitySchema.nullable());

const toValues = (quantity: Quantity | null, unit: Unit): AmountFormValues => ({
  amount: quantity?.amount.toString() ?? '',
  unit: quantity?.unit ?? unit,
});

export const emptyAmountFormValues = (unit: Unit): AmountFormValues => toValues(null, unit);

export const toAmountFormValues = ({ customQuantity, need }: ProductLine): AmountFormValues =>
  toValues(customQuantity ?? suggestedQuantity(need), 'g');

export const toExtraAmountFormValues = (extra: Need): AmountFormValues =>
  toValues(suggestedQuantity(extra), 'g');
