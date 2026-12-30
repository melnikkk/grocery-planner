import { queryOptions, useQuery } from '@tanstack/react-query';
import { retryUnlessMissing } from '@/shared/api/missing-record';
import { queryKeys } from '@/shared/api/query-keys';
import { useQueryToEdit } from '@/shared/api/use-query-to-edit';
import { fetchRecipe, fetchRecipes } from './api';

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
