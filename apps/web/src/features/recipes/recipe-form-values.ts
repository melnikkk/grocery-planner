import { recipeInputSchema, units, type Recipe } from '@grocery-planner/shared';
import { z } from 'zod';
import { toQuantity } from '@/shared/quantity';

// What the inputs hold: text, with an empty value for "none".
const recipeFormValuesSchema = z.object({
  name: z.string(),
  portions: z.string(),
  ingredients: z.array(
    z.object({
      productId: z.string(),
      name: z.string(),
      quantity: z.object({ amount: z.string(), unit: z.enum(units) }),
    }),
  ),
  sourceUrl: z.string(),
  note: z.string(),
});

export type RecipeFormValues = z.infer<typeof recipeFormValuesSchema>;

export const recipeFormSchema = recipeFormValuesSchema
  .transform(({ portions, ingredients, sourceUrl, note, ...values }) => ({
    ...values,
    sourceUrl: sourceUrl || null,
    note: note || null,
    portions: Number(portions),
    ingredients: ingredients.map(({ productId, quantity }) => ({
      productId,
      quantity: toQuantity(quantity),
    })),
  }))
  .pipe(recipeInputSchema);

export const emptyRecipe: RecipeFormValues = {
  name: '',
  portions: '',
  ingredients: [],
  sourceUrl: '',
  note: '',
};

export const toFormValues = (recipe: Recipe): RecipeFormValues => ({
  name: recipe.name,
  portions: recipe.portions.toString(),
  ingredients: recipe.ingredients.map(({ product, quantity }) => ({
    productId: product.id,
    name: product.name,
    quantity: {
      amount: quantity?.amount.toString() ?? '',
      unit: quantity?.unit ?? product.unit,
    },
  })),
  sourceUrl: recipe.sourceUrl ?? '',
  note: recipe.note ?? '',
});
