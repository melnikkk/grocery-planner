import { z } from 'zod';
import { lineStatuses } from '../domain/line-status';
import { units } from '../domain/units';
import { quantitySchema } from './quantity';
import { storeSchema } from './stores';

const neededAmountSchema = z.number().positive().nullable();

export const listGroupSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('store'), store: storeSchema }),
  z.object({ kind: z.literal('fresh') }),
  z.object({ kind: z.literal('any') }),
]);

export type ListGroup = z.infer<typeof listGroupSchema>;

const lineFields = {
  id: z.uuid(),
  name: z.string().min(1),
  group: listGroupSchema,
  movedFrom: listGroupSchema.nullable(),
};

export const lineStatusSchema = z.enum(lineStatuses);

export type LineStatus = z.infer<typeof lineStatusSchema>;

const menuLineSchema = z.object({
  kind: z.literal('menu'),
  ...lineFields,
  productId: z.uuid(),
  brandNote: z.string().min(1).nullable(),
  pack: z.object({ amount: z.number().positive(), unit: z.enum(units) }).nullable(),
  need: z.object({ g: neededAmountSchema, ml: neededAmountSchema, pcs: neededAmountSchema }),
  // False for a taken or at home line whose share of the need is gone.
  isNeeded: z.boolean(),
  customQuantity: quantitySchema.nullable(),
  status: lineStatusSchema,
});

const extraLineSchema = z.object({
  kind: z.literal('extra'),
  ...lineFields,
  quantity: quantitySchema.nullable(),
  status: lineStatusSchema.exclude(['at_home']),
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

const groupTargetSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('store'), storeId: z.uuid() }),
  z.strictObject({ kind: z.literal('fresh') }),
  z.strictObject({ kind: z.literal('any') }),
]);

export type GroupTarget = z.infer<typeof groupTargetSchema>;

export const lineChangeSchema = z.union([
  z.strictObject({ status: lineStatusSchema }),
  z.strictObject({ quantity: quantitySchema.nullable() }),
  z.strictObject({ group: groupTargetSchema }),
]);

export type LineChange = z.infer<typeof lineChangeSchema>;
