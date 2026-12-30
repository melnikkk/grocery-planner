import type { Product } from '@grocery-planner/shared';
import { describe, expect, it } from 'vitest';
import { suggestionDetails, suggestionsFor } from '../suggestions';

const product = (name: string, overrides: Partial<Product> = {}): Product => ({
  id: name,
  name,
  unit: 'g',
  storeId: null,
  buyFresh: false,
  buyOften: false,
  pack: null,
  brandNote: null,
  ...overrides,
});

const oatMilk = product('Oat milk');
const milk = product('Milk');
const bread = product('Bread');
const names = (typed: string) =>
  suggestionsFor([bread, oatMilk, milk], typed).matches.map(({ name }) => name);

describe('the suggestions', () => {
  it('are the products whose name contains the text, whatever the case', () => {
    expect(names('  MIL ')).toEqual(['Oat milk', 'Milk']);
    expect(names('tea')).toEqual([]);
    expect(names('   ')).toEqual([]);
  });

  it('put the product with exactly the typed name first', () => {
    expect(names(' milk ')).toEqual(['Milk', 'Oat milk']);
    expect(suggestionsFor([oatMilk, milk], 'MILK').exact).toBe(milk);
    expect(suggestionsFor([oatMilk, milk], 'mil').exact).toBeUndefined();
  });
});

describe('the details of a suggestion', () => {
  const stores = [{ id: 'lidl', name: 'Lidl' }];

  it.each([
    [{ storeId: 'lidl' }, false, 'Lidl'],
    [{ storeId: 'lidl', pack: { amount: 250, unit: 'g' } }, true, 'Lidl, 250 g pack, On the list'],
    [{}, false, 'No store'],
    [{ storeId: 'lidl', buyFresh: true }, false, 'Buy fresh'],
    [{ storeId: 'unknown' }, true, 'On the list'],
  ] as const)('of %j', (overrides, onList, expected) => {
    expect(suggestionDetails(product('Coffee', overrides), stores, onList)).toBe(expected);
  });
});
