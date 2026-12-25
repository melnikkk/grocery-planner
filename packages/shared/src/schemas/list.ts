import { z } from 'zod';
import { units } from '../domain/units';
import { quantitySchema } from './quantity';
import { storeSchema } from './stores';

const neededAmountSchema = z.number().positive().nullable();

const storeGroupSchema = z.object({ kind: z.literal('store'), store: storeSchema });
const freshGroupSchema = z.object({ kind: z.literal('fresh') });
const anyGroupSchema = z.object({ kind: z.literal('any') });

const lineFields = {
  id: z.uuid(),
  name: z.string().min(1),
};

export const menuLineStatusSchema = z.enum(['open', 'at_home']);

export type MenuLineStatus = z.infer<typeof menuLineStatusSchema>;

const menuLineSchema = z.object({
  kind: z.literal('menu'),
  ...lineFields,
  brandNote: z.string().min(1).nullable(),
  pack: z.object({ amount: z.number().positive(), unit: z.enum(units) }).nullable(),
  need: z.object({ g: neededAmountSchema, ml: neededAmountSchema, pcs: neededAmountSchema }),
  customQuantity: quantitySchema.nullable(),
  status: menuLineStatusSchema,
  group: z.discriminatedUnion('kind', [storeGroupSchema, freshGroupSchema, anyGroupSchema]),
});

const extraLineSchema = z.object({
  kind: z.literal('extra'),
  ...lineFields,
  quantity: quantitySchema.nullable(),
  group: z.discriminatedUnion('kind', [storeGroupSchema, anyGroupSchema]),
});

export const listLineSchema = z.discriminatedUnion('kind', [menuLineSchema, extraLineSchema]);

export type ListLine = z.infer<typeof listLineSchema>;
export type MenuLine = z.infer<typeof menuLineSchema>;
export type ExtraLine = z.infer<typeof extraLineSchema>;

export const extraInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(100, 'This name is too long'),
  quantity: quantitySchema.nullable(),
  storeId: z.uuid().nullable(),
});

export type ExtraInput = z.output<typeof extraInputSchema>;

export const lineChangeSchema = z.union([
  z.strictObject({ status: menuLineStatusSchema }),
  z.strictObject({ quantity: quantitySchema.nullable() }),
]);

export type LineChange = z.infer<typeof lineChangeSchema>;
