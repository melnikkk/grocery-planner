export const units = ['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'pcs', 'pack'] as const;

export type Unit = (typeof units)[number];

// What is already counted in packs needs no size to work out how many to buy.
export const canHavePackSize = (unit: Unit): boolean => unit !== 'pack';

export const packSizeUnits = units.filter(canHavePackSize);

export interface Quantity {
  amount: number;
  unit: Unit;
}

export type BaseUnit = 'g' | 'ml' | 'pcs' | 'pack';

const conversions: Record<Unit, { base: BaseUnit; factor: number }> = {
  g: { base: 'g', factor: 1 },
  kg: { base: 'g', factor: 1000 },
  ml: { base: 'ml', factor: 1 },
  l: { base: 'ml', factor: 1000 },
  tsp: { base: 'ml', factor: 5 },
  tbsp: { base: 'ml', factor: 15 },
  pcs: { base: 'pcs', factor: 1 },
  pack: { base: 'pack', factor: 1 },
};

export const toBaseUnit = ({ amount, unit }: Quantity): { amount: number; unit: BaseUnit } => {
  const { base, factor } = conversions[unit];
  return { amount: amount * factor, unit: base };
};

// Bought only whole, so a part of one is rounded up.
export const isCountedUnit = (unit: BaseUnit): boolean => unit === 'pcs' || unit === 'pack';

export const areCompatibleUnits = (first: Unit, second: Unit): boolean =>
  conversions[first].base === conversions[second].base;
