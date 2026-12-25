import { quantitySchema, suggestedQuantity, units, type MenuLine } from '@grocery-planner/shared';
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

export const toAmountFormValues = ({ customQuantity, need }: MenuLine): AmountFormValues => {
  const quantity = customQuantity ?? suggestedQuantity(need);
  return { amount: quantity?.amount.toString() ?? '', unit: quantity?.unit ?? 'g' };
};
