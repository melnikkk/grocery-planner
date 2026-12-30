import { describe, expect, it } from 'vitest';
import { product } from '@/test-support/products';
import { eater, restrictionTo } from '@/test-support/restrictions';
import { foodWarningsFor } from '../food-warnings-for';

const peanuts = product(1, 'Peanuts');
const milk = product(2, 'Milk');
const basil = product(3, 'Basil');

const textsFor = (...args: Parameters<typeof foodWarningsFor>) =>
  foodWarningsFor(...args).map(({ type, text }) => [type, text]);

describe('the food warnings of some products', () => {
  it('name the person, the product and the type, with the allergies first', () => {
    const eaters = [
      eater(1, 'Ana', [restrictionTo(milk, 'dislike'), restrictionTo(peanuts, 'allergy')]),
      eater(2, 'Mia', [restrictionTo(milk, 'allergy')]),
    ];

    expect(textsFor(eaters, [milk.id, peanuts.id])).toEqual([
      ['allergy', 'Ana: allergy to Peanuts'],
      ['allergy', 'Mia: allergy to Milk'],
      ['dislike', 'Ana: dislikes Milk'],
    ]);
  });

  it('leave out what nobody restricts and what is not among the products', () => {
    const eaters = [eater(1, 'Ana', [restrictionTo(peanuts, 'allergy')]), eater(2, 'Mia')];

    expect(textsFor(eaters, [milk.id, basil.id])).toEqual([]);
    expect(textsFor([], [milk.id])).toEqual([]);
  });
});
