import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  dayFormatAmong,
  daysOfRange,
  formatDateRange,
  formatShortDateRange,
  formatWeekday,
} from '../calendar-days';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('daysOfRange', () => {
  it('has one day for a menu of one day', () => {
    expect(daysOfRange({ startDate: '2026-12-24', endDate: '2026-12-24' })).toEqual(['2026-12-24']);
  });

  it.each([
    ['a month', '2026-01-31', '2026-02-01', ['2026-01-31', '2026-02-01']],
    ['a year', '2026-12-31', '2027-01-01', ['2026-12-31', '2027-01-01']],
    ['a leap day', '2028-02-28', '2028-03-01', ['2028-02-28', '2028-02-29', '2028-03-01']],
  ])('counts over the end of %s', (_name, startDate, endDate, days) => {
    expect(daysOfRange({ startDate, endDate })).toEqual(days);
  });

  it.each([
    ['2026-03-28', '2026-03-30', ['2026-03-28', '2026-03-29', '2026-03-30']],
    ['2026-10-24', '2026-10-26', ['2026-10-24', '2026-10-25', '2026-10-26']],
  ])('neither skips nor repeats a day when the clocks change after %s', (startDate, end, days) => {
    vi.stubEnv('TZ', 'Europe/Berlin');

    expect(daysOfRange({ startDate, endDate: end })).toEqual(days);
  });
});

describe('formatWeekday', () => {
  it('names the weekday of the calendar day, also west of UTC', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles');

    expect(formatWeekday('2026-12-24')).toBe('Thu 24 Dec 2026');
  });
});

describe('a day among the days of a menu', () => {
  it('has no month in a menu of up to four weeks', () => {
    const days = daysOfRange({ startDate: '2026-02-05', endDate: '2026-03-04' });

    expect(days).toHaveLength(28);
    expect(days.map(dayFormatAmong(days))[0]).toBe('Thu 5');
    expect(new Set(days.map(dayFormatAmong(days))).size).toBe(28);
  });

  it('has its month in a longer menu, where two days would look the same', () => {
    const days = daysOfRange({ startDate: '2026-02-05', endDate: '2026-03-05' });
    const labels = days.map(dayFormatAmong(days));

    expect([labels[0], labels.at(-1)]).toEqual(['Thu 5 Feb', 'Thu 5 Mar']);
  });
});

describe('a date range', () => {
  it.each([
    ['one day', '2026-12-25', '2026-12-25', '25 Dec 2026', '25 Dec'],
    ['two years', '2026-12-25', '2027-01-01', '25 Dec 2026 – 1 Jan 2027', '25 Dec – 1 Jan'],
  ])('of %s can be written without the year', (_name, startDate, endDate, full, short) => {
    expect(formatDateRange({ startDate, endDate })).toBe(full);
    expect(formatShortDateRange({ startDate, endDate })).toBe(short);
  });
});
