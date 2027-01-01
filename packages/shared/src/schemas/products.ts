import { z } from 'zod';
import { areCompatibleUnits, canHavePackSize, units } from '../domain/units';
import { nameSchema } from './name';
import { optionalTextSchema } from './optional-text';
import { quantitySchema } from './quantity';

export const productInputSchema = z
  .object({
    name: nameSchema,
    unit: z.enum(units),
    storeId: z.uuid().nullable(),
    buyFresh: z.boolean(),
    buyOften: z.boolean(),
    pack: quantitySchema.nullable(),
    brandNote: optionalTextSchema(200, 'This note is too long'),
  })
  .refine(
    ({ unit, pack }) =>
      pack === null || (canHavePackSize(unit) && areCompatibleUnits(unit, pack.unit)),
    {
      path: ['pack', 'unit'],
      error: 'Choose a pack unit that fits the usual unit',
      when: ({ issues }) => issues.length === 0,
    },
  );

export type ProductInput = z.output<typeof productInputSchema>;

export const bulkProductChangeSchema = z
  .object({
    productIds: z.array(z.uuid()).min(1),
    storeId: z.uuid().nullable().optional(),
    buyFresh: z.boolean().optional(),
    buyOften: z.boolean().optional(),
  })
  .refine(
    ({ storeId, buyFresh, buyOften }) =>
      [storeId, buyFresh, buyOften].some((value) => value !== undefined),
    { error: 'Choose what to change' },
  );

export type BulkProductChange = z.infer<typeof bulkProductChangeSchema>;

export const productSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  unit: z.enum(units),
  storeId: z.uuid().nullable(),
  buyFresh: z.boolean(),
  buyOften: z.boolean(),
  pack: z.object({ amount: z.number().positive(), unit: z.enum(units) }).nullable(),
  brandNote: z.string().min(1).nullable(),
});

export type Product = z.infer<typeof productSchema>;

// Names of what keeps a product from being deleted.
export const productInUseDetailsSchema = z.object({
  recipes: z.array(z.string()),
  people: z.array(z.string()),
});

export type ProductInUseDetails = z.infer<typeof productInUseDetailsSchema>;
