import { extraInputSchema, units, type ExtraLine } from '@grocery-planner/shared';
import { z } from 'zod';
import { toQuantity } from '@/shared/quantity';

// What the inputs hold: text, with an empty value for "none".
const extraFormValuesSchema = z.object({
  name: z.string(),
  quantity: z.object({ amount: z.string(), unit: z.enum(units) }),
  storeId: z.string(),
});

export type ExtraFormValues = z.infer<typeof extraFormValuesSchema>;

export const extraFormSchema = extraFormValuesSchema
  .transform(({ name, quantity, storeId }) => ({
    name,
    quantity: toQuantity(quantity),
    storeId: storeId || null,
  }))
  .pipe(extraInputSchema);

export const emptyExtra: ExtraFormValues = {
  name: '',
  quantity: { amount: '', unit: 'pcs' },
  storeId: '',
};

export const toExtraFormValues = ({ name, quantity, group }: ExtraLine): ExtraFormValues => ({
  name,
  quantity: {
    amount: quantity?.amount.toString() ?? emptyExtra.quantity.amount,
    unit: quantity?.unit ?? emptyExtra.quantity.unit,
  },
  storeId: group.kind === 'store' ? group.store.id : '',
});
