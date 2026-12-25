import type { ListLine } from '@grocery-planner/shared';
import { useSearchParams } from 'react-router';
import { groupLines, linesShownBy, missingLinesNote } from './group-lines';

// The choice is in the URL, so that it is personal and survives a refresh.
export const useGroupFilter = (lines: ReadonlyArray<ListLine>) => {
  const [searchParams] = useSearchParams();
  const chosen = searchParams.get('group');
  const visible = linesShownBy(lines, chosen);
  return { chosen, chips: groupLines(lines), visible, note: missingLinesNote(visible, chosen) };
};
