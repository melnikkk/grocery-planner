import { queryOptions, useQuery } from '@tanstack/react-query';
import { retryUnlessMissing } from '@/shared/api/missing-record';
import { queryKeys } from '@/shared/api/query-keys';
import { useChange } from '@/shared/api/use-change';
import { useQueryToEdit } from '@/shared/api/use-query-to-edit';
import { addRecipe, deleteRecipe, fetchRecipe, fetchRecipes, updateRecipe } from './api';

const recipesQueryKey = queryKeys.topic('recipes');

export const useRecipes = () =>
  useQuery({ queryKey: recipesQueryKey, queryFn: ({ signal }) => fetchRecipes(signal) });

const recipeQuery = (id: string) =>
  queryOptions({
    queryKey: [...recipesQueryKey, id],
    queryFn: ({ signal }) => fetchRecipe(id, signal),
    retry: retryUnlessMissing,
  });

export const useRecipe = (id: string) => useQuery(recipeQuery(id));

export const useRecipeToEdit = (id: string) => useQueryToEdit(recipeQuery(id));

// A refused ingredient means that the products shown are out of date.
const savedKeys = [recipesQueryKey, queryKeys.topic('products')];

export const useAddRecipe = () => useChange(addRecipe, ...savedKeys);

// Menus show recipe names, and their lists add up the ingredients.
export const useUpdateRecipe = () =>
  useChange(updateRecipe, ...savedKeys, queryKeys.topic('menus'), queryKeys.lists);

// Menus say which of their recipes were deleted.
export const useDeleteRecipe = () =>
  useChange(deleteRecipe, recipesQueryKey, queryKeys.topic('menus'));
