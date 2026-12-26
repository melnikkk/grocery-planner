import { z } from 'zod';
import { units } from '../domain/units';
import { optionalTextSchema } from './optional-text';
import { portionsSchema } from './portions';
import { quantitySchema } from './quantity';

const sourceUrlMessage = 'Enter a web address that starts with http:// or https://';

// The URL parser also accepts "https:page", which is not an address people mean.
const webAddressSchema = z
  .url({ protocol: /^https?$/, error: sourceUrlMessage })
  .regex(/^https?:\/\//i, sourceUrlMessage);

const ingredientInputSchema = z.object({
  productId: z.uuid().toLowerCase(),
  quantity: quantitySchema.nullable(),
});

const hasDistinctProducts = (ingredients: ReadonlyArray<{ productId: string }>): boolean =>
  new Set(ingredients.map(({ productId }) => productId)).size === ingredients.length;

export const recipeInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(100, 'This name is too long'),
  portions: portionsSchema,
  sourceUrl: optionalTextSchema(2000, 'This address is too long').pipe(webAddressSchema.nullable()),
  note: optionalTextSchema(2000, 'This note is too long'),
  ingredients: z
    .array(ingredientInputSchema)
    .min(1, 'Add at least one ingredient')
    .max(100, 'There are too many ingredients')
    .refine(hasDistinctProducts, 'Add each product only once'),
});

export type RecipeInput = z.output<typeof recipeInputSchema>;

export const productNotFoundDetailsSchema = z.object({ productIds: z.array(z.uuid()).min(1) });

export const recipeSummarySchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  portions: z.int().positive(),
});

export type RecipeSummary = z.infer<typeof recipeSummarySchema>;

export const recipeOverviewSchema = recipeSummarySchema.extend({
  ingredientCount: z.int().nonnegative(),
});

export type RecipeOverview = z.infer<typeof recipeOverviewSchema>;

export const recipeSchema = recipeSummarySchema.extend({
  sourceUrl: z.string().min(1).nullable(),
  note: z.string().min(1).nullable(),
  ingredients: z.array(
    z.object({
      product: z.object({ id: z.uuid(), name: z.string().min(1), unit: z.enum(units) }),
      quantity: quantitySchema.nullable(),
    }),
  ),
});

export type Recipe = z.infer<typeof recipeSchema>;
