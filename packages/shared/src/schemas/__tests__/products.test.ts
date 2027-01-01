import { describe, expect, it } from 'vitest';
import { bulkProductChangeSchema, productInputSchema } from '../products';

const flour = {
  name: 'Pizza flour',
  unit: 'g',
  storeId: null,
  buyFresh: false,
  buyOften: false,
  pack: { amount: 1, unit: 'kg' },
  brandNote: null,
};

const problemsOf = (overrides: Record<string, unknown>): Array<string> => {
  const result = productInputSchema.safeParse({ ...flour, ...overrides });
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
};

describe('productInputSchema', () => {
  it('trims the name and treats an empty brand note as none', () => {
    const product = productInputSchema.parse({ ...flour, name: ' Pizza flour ', brandNote: '  ' });

    expect(product).toEqual(flour);
  });

  it.each([0.001, 0.07, 0.3, 1.005, 2.675, 1000])('accepts a pack of %d', (amount) => {
    expect(problemsOf({ pack: { amount, unit: 'kg' } })).toEqual([]);
  });

  it.each([0, -1, 0.0001, Number.NaN, 1_000_000, null])('refuses a pack of %j', (amount) => {
    expect(problemsOf({ pack: { amount, unit: 'kg' } })).toContain('pack.amount');
  });

  it.each([
    ['g', 'ml'],
    ['ml', 'kg'],
    ['pcs', 'g'],
    ['pack', 'g'],
    ['pack', 'pack'],
  ])('refuses a product in %s with a pack in %s', (unit, packUnit) => {
    expect(problemsOf({ unit, pack: { amount: 1, unit: packUnit } })).toEqual(['pack.unit']);
  });

  it('accepts a product in tsp with a pack in ml', () => {
    expect(problemsOf({ unit: 'tsp', pack: { amount: 50, unit: 'ml' } })).toEqual([]);
  });
});

describe('bulkProductChangeSchema', () => {
  const productIds = ['11111111-1111-4111-8111-111111111111'];

  it.each([{ storeId: null }, { buyFresh: false }, { buyOften: false }])(
    'accepts %o alone',
    (change) => {
      expect(bulkProductChangeSchema.safeParse({ productIds, ...change }).success).toBe(true);
    },
  );

  it('refuses to change nothing', () => {
    expect(bulkProductChangeSchema.safeParse({ productIds }).success).toBe(false);
  });
});
