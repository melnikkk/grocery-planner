import { describe, expect, it } from 'vitest';
import { needText } from '../amount-text';
import { countedNeed, quantityNeed } from '../counted-need';

const calculated = { g: 750, ml: null, pcs: null, pack: null };

describe('countedNeed', () => {
  it('is the calculated need without a manual amount', () => {
    expect(
      countedNeed({ need: calculated, customQuantity: null, isNeeded: true, extra: null }),
    ).toEqual(calculated);
  });

  it('is the manual amount alone, in its base unit', () => {
    expect(
      countedNeed({
        need: { g: 200, ml: null, pcs: 2, pack: null },
        customQuantity: { amount: 1.1, unit: 'l' },
        isNeeded: true,
        extra: null,
      }),
    ).toEqual({ g: null, ml: 1100, pcs: null, pack: null });
  });
});

describe('countedNeed with an extra', () => {
  const line = { need: calculated, customQuantity: null, isNeeded: true };
  const extra = { g: 250, ml: null, pcs: null, pack: null };

  it('is the menu part and the extra', () => {
    expect(countedNeed({ ...line, extra })).toEqual({ ...calculated, g: 1000 });
    expect(countedNeed({ ...line, customQuantity: { amount: 20, unit: 'g' }, extra })).toEqual({
      ...calculated,
      g: 270,
    });
  });

  it('leaves out a manual amount once the menu needs nothing', () => {
    const unneeded = { need: quantityNeed(null), isNeeded: false, extra };

    expect(countedNeed({ ...unneeded, customQuantity: { amount: 20, unit: 'g' } })).toEqual(extra);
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
