import { useQuery } from '@tanstack/react-query';
import { ApiClientError } from '@/shared/api/api-client-error';
import { queryKeys } from '@/shared/api/query-keys';
import { useChange } from '@/shared/api/use-change';
import { addRecipe, fetchRecipe, fetchRecipes } from './api';

const recipesQueryKey = queryKeys.topic('recipes');

// An address that is not an ID is answered with 400, an unknown ID with 404.
export const isMissingRecipe = (error: unknown): boolean =>
  error instanceof ApiClientError && (error.status === 404 || error.status === 400);

export const useRecipes = () =>
  useQuery({ queryKey: recipesQueryKey, queryFn: ({ signal }) => fetchRecipes(signal) });

export const useRecipe = (id: string) =>
  useQuery({
    queryKey: [...recipesQueryKey, id],
    queryFn: ({ signal }) => fetchRecipe(id, signal),
    retry: (failures, error) => !isMissingRecipe(error) && failures < 3,
  });

// A refused ingredient means that the products shown are out of date.
export const useAddRecipe = () =>
  useChange(addRecipe, recipesQueryKey, queryKeys.topic('products'));
