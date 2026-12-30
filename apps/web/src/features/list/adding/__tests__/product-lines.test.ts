import { noAmounts, type ProductLine } from '@grocery-planner/shared';
import { describe, expect, it } from 'vitest';
import { listedText, withMoreExtra } from '../product-lines';

const butter: ProductLine = {
  kind: 'product',
  id: 'butter',
  productId: 'butter',
  name: 'Butter',
  group: { kind: 'any' },
  movedFrom: null,
  brandNote: null,
  pack: null,
  need: { ...noAmounts, g: 20 },
  isNeeded: true,
  extra: null,
  customQuantity: null,
  status: 'open',
};

const extraOnly: ProductLine = {
  ...butter,
  need: noAmounts,
  isNeeded: false,
  extra: { ...noAmounts, g: 250 },
};

describe('what is on the list of a product', () => {
  it.each([
    [butter, '20 g for the menu'],
    [{ ...butter, extra: extraOnly.extra }, '20 g menu + 250 g extra'],
    [extraOnly, '250 g extra'],
    [{ ...extraOnly, extra: noAmounts }, 'no amount'],
    [{ ...butter, extra: noAmounts }, '20 g'],
    [{ ...butter, isNeeded: false }, '20 g, no longer needed'],
    [{ ...butter, status: 'at_home' as const }, '20 g for the menu, at home'],
  ])('is described', (line, expected) => {
    expect(listedText([line])).toBe(`On the list: ${expected}`);
  });

  it('names every line', () => {
    expect(listedText([{ ...butter, status: 'taken' }, extraOnly])).toBe(
      'On the list: 20 g for the menu, taken; 250 g extra',
    );
  });
});

describe('a line with more extra', () => {
  it('adds to the extra and keeps the menu part', () => {
    const after = withMoreExtra({ amount: 0.25, unit: 'kg' }, butter);

    expect([after.need, after.extra]).toEqual([butter.need, { ...noAmounts, g: 250 }]);
  });
});
