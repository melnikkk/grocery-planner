import type { ListLine } from '@grocery-planner/shared';
import { useSearchParams } from 'react-router';
import { filterChips, filterView } from './group-lines';

// The choice is in the URL, so that it is personal and survives a refresh.
export const useGroupFilter = (lines: ReadonlyArray<ListLine>) => {
  const [searchParams] = useSearchParams();
  const chosen = searchParams.get('group');
  return { chosen, chips: filterChips(lines), ...filterView(lines, chosen) };
};
