import { needText, type ProductLine } from '@grocery-planner/shared';

// A line that is not needed only remembers what it last showed.
export const calculatedText = ({ need, isNeeded }: ProductLine): string | null =>
  isNeeded ? needText(need) : null;
