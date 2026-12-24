import { z } from 'zod';
import { areCompatibleUnits, units } from '../domain/units';

const packSchema = z.object({
  amount: z
    .number('Enter a number')
    .positive('Enter an amount above 0')
    .max(999_999, 'This amount is too large')
    .multipleOf(0.001, 'Use at most 3 decimals'),
  unit: z.enum(units),
});

export const productInputSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name').max(100, 'This name is too long'),
    unit: z.enum(units),
    storeId: z.uuid().nullable(),
    buyFresh: z.boolean(),
    pack: packSchema.nullable(),
    brandNote: z
      .string()
      .trim()
      .max(200, 'This note is too long')
      .nullable()
      .transform((note) => note || null),
  })
  .refine(({ unit, pack }) => pack === null || areCompatibleUnits(unit, pack.unit), {
    path: ['pack', 'unit'],
    error: 'Choose a pack unit that fits the usual unit',
    when: ({ issues }) => issues.length === 0,
  });

export type ProductInput = z.output<typeof productInputSchema>;

export const bulkProductChangeSchema = z
  .object({
    productIds: z.array(z.uuid()).min(1),
    storeId: z.uuid().nullable().optional(),
    buyFresh: z.boolean().optional(),
  })
  .refine(({ storeId, buyFresh }) => storeId !== undefined || buyFresh !== undefined, {
    error: 'Choose what to change',
  });

export type BulkProductChange = z.infer<typeof bulkProductChangeSchema>;

export const productSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  unit: z.enum(units),
  storeId: z.uuid().nullable(),
  buyFresh: z.boolean(),
  pack: z.object({ amount: z.number().positive(), unit: z.enum(units) }).nullable(),
  brandNote: z.string().min(1).nullable(),
});

export type Product = z.infer<typeof productSchema>;
