import { describe, expect, it } from 'vitest';
import { areCompatibleUnits, units } from '../units';

describe('areCompatibleUnits', () => {
  it('pairs weights, volumes, pieces and packs only with their own kind', () => {
    const compatible = Object.fromEntries(
      units.map((unit) => [unit, units.filter((other) => areCompatibleUnits(unit, other))]),
    );

    expect(compatible).toEqual({
      g: ['g', 'kg'],
      kg: ['g', 'kg'],
      ml: ['ml', 'l', 'tsp', 'tbsp'],
      l: ['ml', 'l', 'tsp', 'tbsp'],
      tsp: ['ml', 'l', 'tsp', 'tbsp'],
      tbsp: ['ml', 'l', 'tsp', 'tbsp'],
      pcs: ['pcs'],
      pack: ['pack'],
    });
  });
});
