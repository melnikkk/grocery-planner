import { z } from 'zod';
import { units } from '../domain/units';
import { storeSchema } from './stores';

const neededAmountSchema = z.number().positive().nullable();

export const listLineSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  brandNote: z.string().min(1).nullable(),
  pack: z.object({ amount: z.number().positive(), unit: z.enum(units) }).nullable(),
  need: z.object({ g: neededAmountSchema, ml: neededAmountSchema, pcs: neededAmountSchema }),
  group: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('store'), store: storeSchema }),
    z.object({ kind: z.literal('fresh') }),
    z.object({ kind: z.literal('any') }),
  ]),
});

export type ListLine = z.infer<typeof listLineSchema>;
