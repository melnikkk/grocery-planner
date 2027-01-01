import { describe, expect, it } from 'vitest';
import type { Need } from '../need';
import { packsToBuy } from '../packs';

const need = (overrides: Partial<Need>): Need => ({
  g: null,
  ml: null,
  pcs: null,
  pack: null,
  ...overrides,
});

describe('packsToBuy', () => {
  it.each([
    [750, 1, 'kg', 1],
    [1000, 1, 'kg', 1],
    [1000.4, 1, 'kg', 2],
    [1100, 100, 'g', 11],
    [1100, 0.1, 'kg', 11],
    [2100, 0.7, 'kg', 3],
    [0.3, 0.1, 'g', 3],
  ] as const)('buys for %d g with packs of %d %s: %d', (grams, amount, unit, count) => {
    expect(packsToBuy(need({ g: grams }), { amount, unit })).toBe(count);
  });

  it('counts only the need that fits the pack', () => {
    expect(packsToBuy(need({ g: 200, pcs: 7 }), { amount: 6, unit: 'pcs' })).toBe(2);
    expect(packsToBuy(need({ ml: 30 }), { amount: 1, unit: 'tbsp' })).toBe(2);
  });

  it('has none without a need that fits the pack', () => {
    expect(packsToBuy(need({ pcs: 2 }), { amount: 1, unit: 'kg' })).toBeNull();
    expect(packsToBuy(need({}), { amount: 1, unit: 'kg' })).toBeNull();
  });

  it('rounds pieces up to whole pieces first', () => {
    expect(packsToBuy(need({ pcs: 1.2 }), { amount: 1.5, unit: 'pcs' })).toBe(2);
    expect(packsToBuy(need({ pcs: 3.001 }), { amount: 3.5, unit: 'pcs' })).toBe(2);
  });
});
