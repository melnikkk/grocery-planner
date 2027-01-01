import { describe, expect, it } from 'vitest';
import { quantitiesOf, suggestedQuantity } from '../suggested-quantity';

const need = { g: null, ml: null, pcs: null, pack: null };

describe('quantitiesOf', () => {
  it('has one for each dimension with an amount', () => {
    expect(quantitiesOf({ g: 1200, ml: 15, pcs: 1.5, pack: 1 })).toEqual([
      { amount: 1.2, unit: 'kg' },
      { amount: 15, unit: 'ml' },
      { amount: 2, unit: 'pcs' },
      { amount: 1, unit: 'pack' },
    ]);
    expect(quantitiesOf(need)).toEqual([]);
  });
});

describe('suggestedQuantity', () => {
  it.each([
    [
      { ...need, g: 750 },
      { amount: 750, unit: 'g' },
    ],
    [
      { ...need, g: 1200 },
      { amount: 1.2, unit: 'kg' },
    ],
    [
      { ...need, g: 1234.567 },
      { amount: 1.235, unit: 'kg' },
    ],
    [
      { ...need, ml: 1500 },
      { amount: 1.5, unit: 'l' },
    ],
    [
      { ...need, ml: 0.333 },
      { amount: 0.333, unit: 'ml' },
    ],
    [
      { ...need, pcs: 2.001 },
      { amount: 3, unit: 'pcs' },
    ],
    [
      { ...need, pack: 1.5 },
      { amount: 2, unit: 'pack' },
    ],
  ])('suggests %o as %o', (calculated, quantity) => {
    expect(suggestedQuantity(calculated)).toEqual(quantity);
  });

  it.each([need, { g: 200, ml: null, pcs: 2, pack: null }])(
    'suggests nothing for %o',
    (calculated) => {
      expect(suggestedQuantity(calculated)).toBeNull();
    },
  );
});
