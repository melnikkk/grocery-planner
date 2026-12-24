import { describe, expect, it } from 'vitest';
import { recipeInputSchema } from '../recipes';

const flourId = '22222222-2222-4222-8222-222222222222';
const saltId = 'abcdefab-cdef-4abc-8def-abcdefabcdef';

const recipe = (overrides: Record<string, unknown> = {}) => ({
  name: 'Pizza',
  portions: 4,
  sourceUrl: null,
  note: null,
  ingredients: [{ productId: flourId, quantity: { amount: 500, unit: 'g' } }],
  ...overrides,
});

const messagesFor = (overrides: Record<string, unknown>): Array<string> =>
  recipeInputSchema.safeParse(recipe(overrides)).error?.issues.map((issue) => issue.message) ?? [];

describe('recipeInputSchema', () => {
  it('trims the name and turns blank optional text into nothing', () => {
    expect(recipeInputSchema.parse(recipe({ name: ' Pizza ', sourceUrl: ' ', note: '' }))).toEqual(
      recipe(),
    );
  });

  it('keeps the order of the ingredients and allows one without a quantity', () => {
    const ingredients = [
      { productId: saltId, quantity: null },
      { productId: flourId, quantity: { amount: 0.5, unit: 'kg' } },
    ];

    expect(recipeInputSchema.parse(recipe({ ingredients })).ingredients).toEqual(ingredients);
  });

  it.each([
    'http://example.com',
    'HTTPS://example.com/a?b=1#c',
    'https://www.youtube.com/watch?v=x',
  ])('accepts the source link %s', (sourceUrl) => {
    expect(recipeInputSchema.parse(recipe({ sourceUrl })).sourceUrl).toBe(sourceUrl);
  });

  it.each(['example.com', 'https:page', 'ftp://example.com', 'javascript:alert(1)', 'https://'])(
    'refuses the source link %s',
    (sourceUrl) => {
      expect(messagesFor({ sourceUrl })).toContain(
        'Enter a web address that starts with http:// or https://',
      );
    },
  );

  it.each([
    [{ name: ' ' }, 'Enter a name'],
    [{ portions: 0 }, 'Enter a whole number, 1 or more'],
    [{ portions: 1.5 }, 'Enter a whole number, 1 or more'],
    [{ ingredients: [] }, 'Add at least one ingredient'],
    [
      { ingredients: [{ productId: flourId, quantity: { amount: 0, unit: 'g' } }] },
      'Enter an amount above 0',
    ],
    [
      {
        ingredients: [
          { productId: saltId, quantity: null },
          { productId: saltId.toUpperCase(), quantity: null },
        ],
      },
      'Add each product only once',
    ],
  ])('refuses %j', (overrides, message) => {
    expect(messagesFor(overrides)).toContain(message);
  });
});
