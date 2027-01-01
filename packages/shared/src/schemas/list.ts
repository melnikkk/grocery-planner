import { z } from 'zod';
import { lineStatuses } from '../domain/line-status';
import { units } from '../domain/units';
import { nameSchema } from './name';
import { quantitySchema } from './quantity';
import { storeSchema } from './stores';

const neededAmountSchema = z.number().positive().nullable();

export const listGroupSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('store'), store: storeSchema }),
  z.object({ kind: z.literal('fresh') }),
  z.object({ kind: z.literal('any') }),
]);

export type ListGroup = z.infer<typeof listGroupSchema>;

const needSchema = z.object({
  g: neededAmountSchema,
  ml: neededAmountSchema,
  pcs: neededAmountSchema,
  pack: neededAmountSchema,
});

const lineFields = {
  id: z.uuid(),
  name: z.string().min(1),
  group: listGroupSchema,
  movedFrom: listGroupSchema.nullable(),
};

export const lineStatusSchema = z.enum(lineStatuses);

export type LineStatus = z.infer<typeof lineStatusSchema>;

const productLineSchema = z.object({
  kind: z.literal('product'),
  ...lineFields,
  productId: z.uuid(),
  brandNote: z.string().min(1).nullable(),
  pack: z.object({ amount: z.number().positive(), unit: z.enum(units) }).nullable(),
  need: needSchema,
  // False when the menu needs nothing of this line: its share is gone, or it only holds an extra.
  isNeeded: z.boolean(),
  // Null without an extra part. All amounts null is an extra without an amount.
  extra: needSchema.nullable(),
  customQuantity: quantitySchema.nullable(),
  status: lineStatusSchema,
});

const oneOffLineSchema = z.object({
  kind: z.literal('one_off'),
  ...lineFields,
  quantity: quantitySchema.nullable(),
  status: lineStatusSchema.exclude(['at_home']),
});

export const listLineSchema = z.discriminatedUnion('kind', [productLineSchema, oneOffLineSchema]);

export type ListLine = z.infer<typeof listLineSchema>;
export type ProductLine = z.infer<typeof productLineSchema>;
export type OneOffLine = z.infer<typeof oneOffLineSchema>;

const groupTargetSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('store'), storeId: z.uuid() }),
  z.strictObject({ kind: z.literal('fresh') }),
  z.strictObject({ kind: z.literal('any') }),
]);

export type GroupTarget = z.infer<typeof groupTargetSchema>;

export const oneOffInputSchema = z.strictObject({
  name: nameSchema,
  quantity: quantitySchema.nullable(),
  group: groupTargetSchema,
});

export type OneOffInput = z.output<typeof oneOffInputSchema>;

export const productExtraInputSchema = z.strictObject({
  productId: z.uuid(),
  quantity: quantitySchema.nullable(),
  // Used only when a new line is created for a product with neither "buy fresh" nor a store.
  group: groupTargetSchema,
});

export type ProductExtraInput = z.output<typeof productExtraInputSchema>;

export const productExtrasInputSchema = z.strictObject({
  productIds: z.array(z.uuid()).min(1),
  group: groupTargetSchema,
});

export type ProductExtrasInput = z.output<typeof productExtrasInputSchema>;

export const itemSaveSchema = z.strictObject({ buyOften: z.boolean() });

export type ItemSave = z.output<typeof itemSaveSchema>;

export const listItemInputSchema = z.union([oneOffInputSchema, productExtraInputSchema]);

export const lineChangeSchema = z.union([
  z.strictObject({ status: lineStatusSchema }),
  z.strictObject({ quantity: quantitySchema.nullable() }),
  z.strictObject({ group: groupTargetSchema }),
  z.strictObject({ extra: z.strictObject({ quantity: quantitySchema.nullable() }).nullable() }),
]);

export type LineChange = z.infer<typeof lineChangeSchema>;
