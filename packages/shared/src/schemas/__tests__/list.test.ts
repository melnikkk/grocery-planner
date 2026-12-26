import { describe, expect, it } from 'vitest';
import { listItemInputSchema, lineChangeSchema, oneOffInputSchema } from '../list';

describe('oneOffInputSchema', () => {
  const input = { name: '  Napkins ', quantity: null, group: { kind: 'any' } };

  it('trims the name, which is all that is required', () => {
    expect(oneOffInputSchema.parse(input)).toEqual({ ...input, name: 'Napkins' });
  });

  it.each(['   ', 'a'.repeat(101)])('refuses the name %j', (name) => {
    expect(oneOffInputSchema.safeParse({ ...input, name }).success).toBe(false);
  });

  it.each([{ kind: 'fresh' }, { kind: 'store', storeId: '11111111-1111-4111-8111-111111111111' }])(
    'accepts the group %o',
    (group) => {
      expect(oneOffInputSchema.safeParse({ ...input, group }).success).toBe(true);
    },
  );

  it.each([undefined, { kind: 'store' }, { kind: 'fresh', storeId: null }])(
    'refuses the group %o',
    (group) => {
      expect(oneOffInputSchema.safeParse({ ...input, group }).success).toBe(false);
    },
  );
});

describe('listItemInputSchema', () => {
  const rest = { quantity: null, group: { kind: 'any' } };
  const productId = '11111111-1111-4111-8111-111111111111';

  it.each([
    { name: 'Napkins', ...rest },
    { productId, ...rest },
  ])('accepts %o', (input) => {
    expect(listItemInputSchema.parse(input)).toEqual(input);
  });

  it.each([rest, { name: 'Napkins', productId, ...rest }, { productId: 'flour', ...rest }])(
    'refuses %o',
    (input) => {
      expect(listItemInputSchema.safeParse(input).success).toBe(false);
    },
  );
});

describe('lineChangeSchema', () => {
  it.each([
    { status: 'at_home' },
    { status: 'open' },
    { status: 'taken' },
    { quantity: null },
    { extra: null },
    { extra: { quantity: null } },
  ])('accepts %o', (change) => {
    expect(lineChangeSchema.safeParse(change).success).toBe(true);
  });

  it.each([
    {},
    { status: 'gone' },
    { quantity: { amount: 0, unit: 'g' } },
    { status: 'open', quantity: null },
    { status: 'open', name: 'Flour' },
    { extra: {} },
    { extra: { quantity: null, name: 'Flour' } },
  ])('refuses %o', (change) => {
    expect(lineChangeSchema.safeParse(change).success).toBe(false);
  });
});
