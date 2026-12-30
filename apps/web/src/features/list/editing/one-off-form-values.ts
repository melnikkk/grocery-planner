import {
  oneOffInputSchema,
  groupKeyOf,
  normalGroupOf,
  units,
  type OneOffLine,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { toQuantity } from '@/shared/quantity';
import { targetOfKey } from '../group-targets';

// What the inputs hold: text, with an empty amount for "none".
const oneOffFormValuesSchema = z.object({
  name: z.string(),
  quantity: z.object({ amount: z.string(), unit: z.enum(units) }),
  group: z.string(),
});

export type OneOffFormValues = z.infer<typeof oneOffFormValuesSchema>;

export const oneOffFormSchema = oneOffFormValuesSchema
  .transform(({ name, quantity, group }) => ({
    name,
    quantity: toQuantity(quantity),
    group: targetOfKey(group),
  }))
  .pipe(oneOffInputSchema);

// The form edits the item's own group, which is not where a moved line is.
export const toOneOffFormValues = (line: OneOffLine): OneOffFormValues => {
  const { name, quantity } = line;
  return {
    name,
    quantity: { amount: quantity?.amount.toString() ?? '', unit: quantity?.unit ?? 'pcs' },
    group: groupKeyOf(normalGroupOf(line)),
  };
};
