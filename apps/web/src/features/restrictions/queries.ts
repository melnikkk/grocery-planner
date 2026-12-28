import type { RestrictionType } from '@grocery-planner/shared';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/query-keys';
import { useChange } from '@/shared/api/use-change';
import {
  addPerson,
  addRestriction,
  changeRestriction,
  fetchEaters,
  removePerson,
  removeRestriction,
  updatePerson,
} from './api';

const eatersQueryKey = queryKeys.topic('restrictions');

export const useEaters = () =>
  useQuery({ queryKey: eatersQueryKey, queryFn: ({ signal }) => fetchEaters(signal) });

export const useAddPerson = () => useChange(addPerson, eatersQueryKey);

export const useUpdatePerson = () => useChange(updatePerson, eatersQueryKey);

export const useRemovePerson = () => useChange(removePerson, eatersQueryKey);

// A refused product means that the products shown are out of date.
export const useAddRestriction = () =>
  useChange(addRestriction, eatersQueryKey, queryKeys.topic('products'));

export const useChangeRestriction = (id: string) =>
  useChange((type: RestrictionType) => changeRestriction(id, type), eatersQueryKey);

export const useRemoveRestriction = (id: string) =>
  useChange(() => removeRestriction(id), eatersQueryKey);
