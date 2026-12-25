import { needText, type MenuLine } from '@grocery-planner/shared';

// A line that is not needed only remembers what it last showed.
export const calculatedText = ({ need, isNeeded }: MenuLine): string | null =>
  isNeeded ? needText(need) : null;
