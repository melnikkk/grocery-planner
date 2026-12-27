import { coveredBy } from '../covered';
import { noAmounts, type Need } from '../need';
import type { Quantity } from '../units';

export interface TestLine {
  status: 'open' | 'taken' | 'at_home';
  need: Need;
  covered: Need;
  isNeeded: boolean;
  extra: Need | null;
  customQuantity: Quantity | null;
}

export const amounts = (need: Partial<Need>): Need => ({ ...noAmounts, ...need });

export const openLine = (need: Partial<Need>): TestLine => ({
  status: 'open',
  need: amounts(need),
  covered: noAmounts,
  isNeeded: true,
  extra: null,
  customQuantity: null,
});

const coveringLine = (
  status: 'taken' | 'at_home',
  grams: number | null,
  pack: Quantity | null,
): TestLine => ticked(openLine({ g: grams }), status, pack);

export const extraOnlyLine = (extra: Partial<Need>): TestLine => ({
  ...openLine({}),
  isNeeded: false,
  extra: amounts(extra),
});

export const ticked = (
  line: TestLine,
  status: 'taken' | 'at_home',
  pack: Quantity | null = null,
): TestLine => ({
  ...line,
  status,
  covered: coveredBy(status, { ...line, pack }),
});

// Grams of null mean "to taste".
export const takenLine = (grams: number | null, pack: Quantity | null = null): TestLine =>
  coveringLine('taken', grams, pack);

export const atHomeLine = (grams: number): TestLine => coveringLine('at_home', grams, null);
