import { describe, expect, it } from 'vitest';
import { coveredBy, coveredForMenu } from '../covered';
import { noAmounts, type Need } from '../need';
import type { Quantity } from '../units';

const amounts = (need: Partial<Need>): Need => ({ ...noAmounts, ...need });
const kilo: Quantity = { amount: 1, unit: 'kg' };

const line = (
  need: Partial<Need>,
  customQuantity: Quantity | null = null,
  pack: Quantity | null = null,
) => ({
  need: amounts(need),
  covered: noAmounts,
  customQuantity,
  isNeeded: true,
  extra: null,
  pack,
});

describe('what a taken line covers', () => {
  it('is the need without a pack or an edited amount', () => {
    expect(coveredBy('taken', line({ g: 500 }))).toEqual(amounts({ g: 500 }));
  });

  it('counts the packs bought in full', () => {
    expect(coveredBy('taken', line({ g: 500 }, null, kilo))).toEqual(amounts({ g: 1000 }));
    expect(coveredBy('taken', line({ g: 1200 }, null, kilo))).toEqual(amounts({ g: 2000 }));
  });

  it.each<[string, Quantity, number]>([
    ['above the need', { amount: 800, unit: 'g' }, 800],
    ['below the need', { amount: 200, unit: 'g' }, 500],
  ])('is the larger of the need and an edited amount %s', (_name, custom, covered) => {
    expect(coveredBy('taken', line({ g: 500 }, custom))).toEqual(amounts({ g: covered }));
  });

  it('takes the packs from the edited amount when there is one', () => {
    expect(coveredBy('taken', line({ g: 500 }, { amount: 1.2, unit: 'kg' }, kilo))).toEqual(
      amounts({ g: 2000 }),
    );
    expect(coveredBy('taken', line({ g: 1500 }, { amount: 200, unit: 'g' }, kilo))).toEqual(
      amounts({ g: 1500 }),
    );
  });

  it('keeps an edited amount of another dimension apart, without packs', () => {
    expect(coveredBy('taken', line({ g: 500 }, { amount: 2, unit: 'pcs' }, kilo))).toEqual(
      amounts({ g: 500, pcs: 2 }),
    );
  });

  it('is chosen for each dimension on its own', () => {
    expect(coveredBy('taken', line({ g: 200, pcs: 2 }, null, kilo))).toEqual(
      amounts({ g: 1000, pcs: 2 }),
    );
  });

  it('rounds pieces up, also in packs', () => {
    expect(coveredBy('taken', line({ pcs: 2.5 }))).toEqual(amounts({ pcs: 3 }));
    expect(coveredBy('taken', line({ pcs: 6.5 }, null, { amount: 6, unit: 'pcs' }))).toEqual(
      amounts({ pcs: 12 }),
    );
  });

  it('rounds a product counted in packs up', () => {
    expect(coveredBy('taken', line({ pack: 1.5 }))).toEqual(amounts({ pack: 2 }));
  });

  it('adds no pack for floating point noise', () => {
    const pack: Quantity = { amount: 0.1, unit: 'g' };

    expect(coveredBy('taken', line({ g: 0.3 }, null, pack))).toEqual(amounts({ g: 0.3 }));
  });

  it('is nothing for "to taste", unless an amount was entered', () => {
    expect(coveredBy('taken', line({}, null, kilo))).toEqual(noAmounts);
    expect(coveredBy('taken', line({}, { amount: 200, unit: 'g' }, kilo))).toEqual(
      amounts({ g: 1000 }),
    );
  });
});

describe('what a line with an extra covers', () => {
  const withExtraLine = { ...line({ g: 500 }, null, kilo), extra: amounts({ g: 700 }) };

  it('counts both parts, in packs of the total when taken', () => {
    expect(coveredBy('taken', withExtraLine)).toEqual(amounts({ g: 2000 }));
    expect(coveredBy('at_home', withExtraLine)).toEqual(amounts({ g: 1200 }));
  });

  it('leaves the menu what the extra does not use', () => {
    const covered = amounts({ g: 1000, pcs: 2 });

    expect(coveredForMenu({ covered, extra: amounts({ g: 250 }) })).toEqual(
      amounts({ g: 750, pcs: 2 }),
    );
    expect(coveredForMenu({ covered, extra: null })).toEqual(covered);
  });
});

describe('what a line at home covers', () => {
  it('is the larger of the need and the edited amount, without packs', () => {
    expect(coveredBy('at_home', line({ g: 500 }, null, kilo))).toEqual(amounts({ g: 500 }));
    expect(coveredBy('at_home', line({ g: 500 }, { amount: 2, unit: 'kg' }, kilo))).toEqual(
      amounts({ g: 2000 }),
    );
    expect(coveredBy('at_home', line({ g: 500 }, { amount: 100, unit: 'g' }))).toEqual(
      amounts({ g: 500 }),
    );
  });

  it('does not round pieces up', () => {
    expect(coveredBy('at_home', line({ pcs: 2.5 }))).toEqual(amounts({ pcs: 2.5 }));
  });
});
