import { describe, expect, it } from 'vitest';
import { needText } from '../amount-text';
import { countedNeed, quantityNeed } from '../counted-need';

const calculated = { g: 750, ml: null, pcs: null };

describe('countedNeed', () => {
  it('is the calculated need without a manual amount', () => {
    expect(countedNeed({ need: calculated, customQuantity: null })).toEqual(calculated);
  });

  it('is the manual amount alone, in its base unit', () => {
    expect(
      countedNeed({
        need: { g: 200, ml: null, pcs: 2 },
        customQuantity: { amount: 1.1, unit: 'l' },
      }),
    ).toEqual({ g: null, ml: 1100, pcs: null });
  });
});

describe('quantityNeed', () => {
  it('reads a typed amount as a need reads', () => {
    expect(needText(quantityNeed({ amount: 1500, unit: 'g' }))).toBe('1.5 kg');
  });

  it('has no amount for none', () => {
    expect(needText(quantityNeed(null))).toBeNull();
  });
});
