import { describe, expect, it } from 'vitest';
import { shiftedDay } from '../shifted-day';

describe('shiftedDay', () => {
  it.each([
    ['the first day', '2026-12-24', '2026-12-24', '2027-01-10', '2027-01-10'],
    ['a later day', '2026-12-26', '2026-12-24', '2027-01-10', '2027-01-12'],
    ['an earlier start', '2026-12-26', '2026-12-24', '2026-11-29', '2026-12-01'],
    ['a leap day on the way', '2027-03-01', '2027-02-27', '2028-02-27', '2028-02-29'],
    ['a change to summer time', '2027-01-05', '2027-01-01', '2027-03-26', '2027-03-30'],
  ])('keeps the distance for %s', (_case, day, from, to, shifted) => {
    expect(shiftedDay(day, from, to)).toBe(shifted);
  });
});
