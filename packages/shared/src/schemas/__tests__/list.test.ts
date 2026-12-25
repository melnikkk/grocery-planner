import { describe, expect, it } from 'vitest';
import { extraInputSchema, lineChangeSchema } from '../list';

describe('extraInputSchema', () => {
  const input = { name: '  Napkins ', quantity: null, group: { kind: 'any' } };

  it('trims the name, which is all that is required', () => {
    expect(extraInputSchema.parse(input)).toEqual({ ...input, name: 'Napkins' });
  });

  it.each(['   ', 'a'.repeat(101)])('refuses the name %j', (name) => {
    expect(extraInputSchema.safeParse({ ...input, name }).success).toBe(false);
  });

  it.each([{ kind: 'fresh' }, { kind: 'store', storeId: '11111111-1111-4111-8111-111111111111' }])(
    'accepts the group %o',
    (group) => {
      expect(extraInputSchema.safeParse({ ...input, group }).success).toBe(true);
    },
  );

  it.each([undefined, { kind: 'store' }, { kind: 'fresh', storeId: null }])(
    'refuses the group %o',
    (group) => {
      expect(extraInputSchema.safeParse({ ...input, group }).success).toBe(false);
    },
  );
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
