import { productInputSchema, units, type Product } from '@grocery-planner/shared';
import { z } from 'zod';

// What the inputs hold: text, with an empty value for "none".
const productFormValuesSchema = z.object({
  name: z.string(),
  unit: z.enum(units),
  storeId: z.string(),
  buyFresh: z.boolean(),
  pack: z.object({ amount: z.string(), unit: z.enum(units) }),
  brandNote: z.string(),
});

export type ProductFormValues = z.infer<typeof productFormValuesSchema>;

export const productFormSchema = productFormValuesSchema
  .transform(({ storeId, pack, brandNote, ...values }) => ({
    ...values,
    storeId: storeId || null,
    brandNote: brandNote || null,
    pack:
      pack.amount.trim() === ''
        ? null
        : { amount: Number(pack.amount.replace(',', '.')), unit: pack.unit },
  }))
  .pipe(productInputSchema);

export const emptyProduct: ProductFormValues = {
  name: '',
  unit: 'g',
  storeId: '',
  buyFresh: false,
  pack: { amount: '', unit: 'g' },
  brandNote: '',
};

export const toFormValues = (product: Product): ProductFormValues => ({
  name: product.name,
  unit: product.unit,
  storeId: product.storeId ?? '',
  buyFresh: product.buyFresh,
  pack: {
    amount: product.pack?.amount.toString() ?? '',
    unit: product.pack?.unit ?? product.unit,
  },
  brandNote: product.brandNote ?? '',
});
