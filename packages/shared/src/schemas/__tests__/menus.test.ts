import { describe, expect, it } from 'vitest';
import { dishChangeSchema, menuInputSchema } from '../menus';

const issuesFor = (startDate: string, endDate: string): Array<[string, string]> =>
  menuInputSchema
    .safeParse({ startDate, endDate })
    .error?.issues.map((issue) => [issue.path.join('.'), issue.message]) ?? [];

describe('menuInputSchema', () => {
  it.each([
    ['2026-12-24', '2026-12-24'],
    ['2026-12-24', '2027-01-03'],
    ['2000-01-01', '2100-12-31'],
    ['2028-02-29', '2028-03-01'],
  ])('accepts a menu from %s to %s', (startDate, endDate) => {
    expect(menuInputSchema.parse({ startDate, endDate })).toEqual({ startDate, endDate });
  });

  it('refuses an end date before the start date', () => {
    expect(issuesFor('2026-12-24', '2026-12-23')).toEqual([
      ['endDate', 'The end date cannot be before the start date'],
    ]);
  });

  it.each(['', '24.12.2026', '2027-02-29', '2026-12-24T00:00:00Z', '20266-01-01'])(
    'refuses %j as a date',
    (date) => {
      expect(issuesFor(date, '2026-12-24')).toContainEqual(['startDate', 'Enter a date']);
    },
  );

  it.each(['0001-01-01', '1999-12-31', '2101-01-01'])('refuses the year of %s', (date) => {
    expect(issuesFor('2026-12-24', date)).toContainEqual([
      'endDate',
      'Enter a year between 2000 and 2100',
    ]);
  });
});

describe('dishChangeSchema', () => {
  it.each([1, 1000])('accepts %d portions', (portions) => {
    expect(dishChangeSchema.parse({ portions })).toEqual({ portions });
  });

  it.each([
    [0, 'Enter a whole number, 1 or more'],
    [1.5, 'Enter a whole number, 1 or more'],
    ['2', 'Enter a whole number, 1 or more'],
    [1001, 'This number is too large'],
  ])('refuses %j portions', (portions, message) => {
    expect(dishChangeSchema.safeParse({ portions }).error?.issues[0]?.message).toBe(message);
  });
});

describe('dishChangeSchema with a day', () => {
  it.each([[{ day: '2026-12-24' }], [{ day: null }], [{ portions: 2, day: '2028-02-29' }]])(
    'accepts %j and adds no other field',
    (change) => {
      expect(dishChangeSchema.parse(change)).toStrictEqual(change);
    },
  );

  it('refuses a change of nothing', () => {
    expect(dishChangeSchema.safeParse({}).error?.issues[0]?.message).toBe(
      'Send portions, a day or both',
    );
  });

  it.each(['', '2027-02-29', '24.12.2026', '1999-12-31'])('refuses %j as a day', (day) => {
    expect(dishChangeSchema.safeParse({ day }).success).toBe(false);
  });
});
