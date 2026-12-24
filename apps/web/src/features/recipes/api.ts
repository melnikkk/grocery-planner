import {
  recipeSchema,
  recipeSummarySchema,
  type Recipe,
  type RecipeInput,
  type RecipeSummary,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

export const fetchRecipes = (signal: AbortSignal): Promise<Array<RecipeSummary>> =>
  apiRequest({ path: '/recipes', schema: z.array(recipeSummarySchema), signal });

export const fetchRecipe = (id: string, signal: AbortSignal): Promise<Recipe> =>
  apiRequest({ path: `/recipes/${encodeURIComponent(id)}`, schema: recipeSchema, signal });

export const addRecipe = (body: RecipeInput): Promise<Recipe> =>
  apiRequest({ path: '/recipes', method: 'POST', body, schema: recipeSchema });

interface RecipeUpdate {
  id: string;
  input: RecipeInput;
}

export const updateRecipe = ({ id, input }: RecipeUpdate): Promise<Recipe> =>
  apiRequest({
    path: `/recipes/${encodeURIComponent(id)}`,
    method: 'PUT',
    body: input,
    schema: recipeSchema,
  });

export const deleteRecipe = (id: string): Promise<void> =>
  apiRequest({ path: `/recipes/${encodeURIComponent(id)}`, method: 'DELETE', schema: z.void() });
