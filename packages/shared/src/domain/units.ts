export const units = ['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'pcs'] as const;

export type Unit = (typeof units)[number];

export interface Quantity {
  amount: number;
  unit: Unit;
}

export type BaseUnit = 'g' | 'ml' | 'pcs';

const conversions: Record<Unit, { base: BaseUnit; factor: number }> = {
  g: { base: 'g', factor: 1 },
  kg: { base: 'g', factor: 1000 },
  ml: { base: 'ml', factor: 1 },
  l: { base: 'ml', factor: 1000 },
  tsp: { base: 'ml', factor: 5 },
  tbsp: { base: 'ml', factor: 15 },
  pcs: { base: 'pcs', factor: 1 },
};

export const toBaseUnit = ({ amount, unit }: Quantity): { amount: number; unit: BaseUnit } => {
  const { base, factor } = conversions[unit];
  return { amount: amount * factor, unit: base };
};

export const areCompatibleUnits = (first: Unit, second: Unit): boolean =>
  conversions[first].base === conversions[second].base;
