import { queryOptions, useQuery } from '@tanstack/react-query';
import { retryUnlessMissing } from '@/shared/api/missing-record';
import { queryKeys } from '@/shared/api/query-keys';
import { useChange } from '@/shared/api/use-change';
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

// A form copies the recipe once, so it must not start from an older cached answer.
export const useRecipeToEdit = (id: string) => {
  const query = recipeQuery(id);
  return useQuery({ ...query, queryKey: [...query.queryKey, 'edit'], gcTime: 0 });
};

// A refused ingredient means that the products shown are out of date.
const savedKeys = [recipesQueryKey, queryKeys.topic('products')];

export const useAddRecipe = () => useChange(addRecipe, ...savedKeys);

// Menus show recipe names.
export const useUpdateRecipe = () =>
  useChange(updateRecipe, ...savedKeys, queryKeys.topic('menus'));

export const useDeleteRecipe = () => useChange(deleteRecipe, recipesQueryKey);
