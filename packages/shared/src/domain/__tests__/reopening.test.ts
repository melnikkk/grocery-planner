import { describe, expect, it } from 'vitest';
import { reopenedNeed } from '../reopening';
import { amounts } from './product-lines';

const needed = (grams: number | null) => ({
  need: amounts({ g: grams }),
  isNeeded: true,
  extra: null,
});
const notNeeded = (grams: number) => ({
  need: amounts({ g: grams }),
  isNeeded: false,
  extra: null,
});

describe('the need of a reopened line', () => {
  it('stays as it is without another open line', () => {
    expect(reopenedNeed(needed(500), undefined)).toEqual(needed(500));
    expect(reopenedNeed(notNeeded(500), undefined)).toEqual(notNeeded(500));
  });

  it('takes over the need of the other open line', () => {
    expect(reopenedNeed(needed(500), needed(300))).toEqual(needed(800));
    expect(reopenedNeed(needed(null), needed(300))).toEqual(needed(300));
  });

  it('adds nothing of its own when it was no longer needed', () => {
    expect(reopenedNeed(notNeeded(500), needed(300))).toEqual(needed(300));
  });

  it('adds up the extras of both lines', () => {
    const extra = (grams: number | null) => ({
      ...notNeeded(500),
      need: amounts({}),
      extra: amounts({ g: grams }),
    });

    expect(reopenedNeed({ ...needed(20), extra: amounts({ g: 100 }) }, extra(250))).toEqual({
      ...needed(20),
      extra: amounts({ g: 350 }),
    });
    expect(reopenedNeed(notNeeded(500), extra(250))).toEqual(extra(250));
    expect(reopenedNeed(extra(null), undefined)).toEqual(extra(null));
  });
});
