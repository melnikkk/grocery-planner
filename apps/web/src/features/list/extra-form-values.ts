import {
  oneOffInputSchema,
  groupKeyOf,
  normalGroupOf,
  units,
  type OneOffLine,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { toQuantity } from '@/shared/quantity';
import { targetOfKey } from './group-targets';

// What the inputs hold: text, with an empty amount for "none".
const extraFormValuesSchema = z.object({
  name: z.string(),
  quantity: z.object({ amount: z.string(), unit: z.enum(units) }),
  group: z.string(),
});

export type ExtraFormValues = z.infer<typeof extraFormValuesSchema>;

export const extraFormSchema = extraFormValuesSchema
  .transform(({ name, quantity, group }) => ({
    name,
    quantity: toQuantity(quantity),
    group: targetOfKey(group),
  }))
  .pipe(oneOffInputSchema);

// The form edits the extra's own group, which is not where a moved line is.
export const toExtraFormValues = (line: OneOffLine): ExtraFormValues => {
  const { name, quantity } = line;
  return {
    name,
    quantity: { amount: quantity?.amount.toString() ?? '', unit: quantity?.unit ?? 'pcs' },
    group: groupKeyOf(normalGroupOf(line)),
  };
};
