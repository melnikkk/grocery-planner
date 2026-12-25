import { describe, expect, it } from 'vitest';
import { extraInputSchema, lineChangeSchema } from '../list';

describe('extraInputSchema', () => {
  const input = { name: '  Napkins ', quantity: null, storeId: null };

  it('trims the name, which is all that is required', () => {
    expect(extraInputSchema.parse(input)).toEqual({ ...input, name: 'Napkins' });
  });

  it.each(['   ', 'a'.repeat(101)])('refuses the name %j', (name) => {
    expect(extraInputSchema.safeParse({ ...input, name }).success).toBe(false);
  });
});

describe('lineChangeSchema', () => {
  it.each([{ status: 'at_home' }, { status: 'open' }, { status: 'taken' }, { quantity: null }])(
    'accepts %o',
    (change) => {
      expect(lineChangeSchema.safeParse(change).success).toBe(true);
    },
  );

  it.each([
    {},
    { status: 'gone' },
    { quantity: { amount: 0, unit: 'g' } },
    { status: 'open', quantity: null },
    { status: 'open', name: 'Flour' },
  ])('refuses %o', (change) => {
    expect(lineChangeSchema.safeParse(change).success).toBe(false);
  });
});
