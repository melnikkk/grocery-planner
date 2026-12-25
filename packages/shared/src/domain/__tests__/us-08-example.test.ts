import { describe, expect, it } from 'vitest';
import { amountText } from '../amount-text';
import { needOf, type IngredientUse } from '../need';
import type { Quantity } from '../units';

const pizza = (quantity: Quantity | null): IngredientUse => ({
  quantity,
  portions: 6,
  recipePortions: 4,
});
const pancakes = pizza;
const salad = (quantity: Quantity): IngredientUse => ({
  quantity,
  portions: 4,
  recipePortions: 2,
});

const kilogramPack: Quantity = { amount: 1, unit: 'kg' };

const lineOf = (uses: Array<IngredientUse>, pack: Quantity | null = null): string | null =>
  amountText({ need: needOf(uses), pack });

describe('the worked example of US-08', () => {
  it('adds up every product of the three recipes', () => {
    expect({
      pizzaFlour: lineOf([pizza({ amount: 500, unit: 'g' })], kilogramPack),
      regularFlour: lineOf([pancakes({ amount: 300, unit: 'g' })], kilogramPack),
      milk: lineOf([pancakes({ amount: 500, unit: 'ml' })]),
      eggs: lineOf([pancakes({ amount: 2, unit: 'pcs' })]),
      tomatoes: lineOf([pizza({ amount: 400, unit: 'g' }), salad({ amount: 300, unit: 'g' })]),
      salt: lineOf([pizza(null)]),
    }).toEqual({
      pizzaFlour: '750 g (1 × 1 kg)',
      regularFlour: '450 g (1 × 1 kg)',
      milk: '750 ml',
      eggs: '3 pcs',
      tomatoes: '1.2 kg',
      salt: null,
    });
  });
});
