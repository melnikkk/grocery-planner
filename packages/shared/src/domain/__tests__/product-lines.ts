import { coveredBy } from '../covered';
import { noAmounts, type Need } from '../need';
import type { Quantity } from '../units';

export interface TestLine {
  status: 'open' | 'taken' | 'at_home';
  need: Need;
  covered: Need;
  isNeeded: boolean;
}

export const amounts = (need: Partial<Need>): Need => ({ ...noAmounts, ...need });

export const openLine = (need: Partial<Need>): TestLine => ({
  status: 'open',
  need: amounts(need),
  covered: noAmounts,
  isNeeded: true,
});

const coveringLine = (
  status: 'taken' | 'at_home',
  grams: number | null,
  pack: Quantity | null,
): TestLine => {
  const need = amounts({ g: grams });
  return {
    status,
    need,
    covered: coveredBy(status, { need, customQuantity: null, pack }),
    isNeeded: true,
  };
};

// Grams of null mean "to taste".
export const takenLine = (grams: number | null, pack: Quantity | null = null): TestLine =>
  coveringLine('taken', grams, pack);

export const atHomeLine = (grams: number): TestLine => coveringLine('at_home', grams, null);
