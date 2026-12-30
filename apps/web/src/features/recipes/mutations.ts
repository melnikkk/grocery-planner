import { queryKeys } from '@/shared/api/query-keys';
import { useChange } from '@/shared/api/use-change';
import { addRecipe, deleteRecipe, updateRecipe } from './api';

const recipesQueryKey = queryKeys.topic('recipes');

// A refused ingredient means that the products shown are out of date.
const savedKeys = [recipesQueryKey, queryKeys.topic('products')];

export const useAddRecipe = () => useChange(addRecipe, ...savedKeys);

// Menus show recipe names, and their lists add up the ingredients.
export const useUpdateRecipe = () =>
  useChange(updateRecipe, ...savedKeys, queryKeys.topic('menus'), queryKeys.lists);

// Menus say which of their recipes were deleted.
export const useDeleteRecipe = () =>
  useChange(deleteRecipe, recipesQueryKey, queryKeys.topic('menus'));
