import { describe, expect, it } from 'vitest';
import { needOf, type IngredientUse } from '../need';
import type { Unit } from '../units';

const use = (amount: number, unit: Unit, portions = 4, recipePortions = 4): IngredientUse => ({
  quantity: { amount, unit },
  portions,
  recipePortions,
});

const toTaste: IngredientUse = { quantity: null, portions: 4, recipePortions: 4 };

describe('needOf', () => {
  it('scales by the portions to cook over the portions of the recipe', () => {
    expect(needOf([use(500, 'g', 6, 4)])).toEqual({ g: 750, ml: null, pcs: null, pack: null });
  });

  it.each<[Array<IngredientUse>, number]>([
    [[use(1, 'kg'), use(200, 'g')], 1200],
    [[use(300, 'g', 4, 2), use(400, 'g', 6, 4)], 1200],
  ])('adds up compatible weights', (uses, grams) => {
    expect(needOf(uses)).toEqual({ g: grams, ml: null, pcs: null, pack: null });
  });

  it('converts every volume unit to millilitres', () => {
    expect(needOf([use(1, 'l'), use(10, 'ml'), use(2, 'tsp'), use(3, 'tbsp')])).toEqual({
      g: null,
      ml: 1065,
      pcs: null,
      pack: null,
    });
  });

  it('keeps incompatible units apart', () => {
    expect(needOf([use(200, 'g'), use(2, 'pcs'), use(5, 'ml'), use(1, 'pack')])).toEqual({
      g: 200,
      ml: 5,
      pcs: 2,
      pack: 1,
    });
  });

  it('is to taste without any amount, and shows only the amounts when there are some', () => {
    expect(needOf([toTaste, toTaste])).toEqual({ g: null, ml: null, pcs: null, pack: null });
    expect(needOf([toTaste, use(5, 'g')])).toEqual({ g: 5, ml: null, pcs: null, pack: null });
  });

  it('rounds to 3 decimals only after summing', () => {
    const third = use(1, 'g', 1, 3);

    expect(needOf([third, third, third]).g).toBe(1);
    expect(needOf([third]).g).toBe(0.333);
    expect(needOf([use(2.001, 'g', 1, 2)]).g).toBe(1.001);
  });

  it('never rounds a positive amount to zero', () => {
    expect(needOf([use(0.001, 'g', 1, 1000)]).g).toBe(0.001);
  });
});
