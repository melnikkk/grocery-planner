export const units = ['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'pcs'] as const;

export type Unit = (typeof units)[number];

const dimensions: Record<Unit, 'weight' | 'volume' | 'pieces'> = {
  g: 'weight',
  kg: 'weight',
  ml: 'volume',
  l: 'volume',
  tsp: 'volume',
  tbsp: 'volume',
  pcs: 'pieces',
};

export const areCompatibleUnits = (first: Unit, second: Unit): boolean =>
  dimensions[first] === dimensions[second];
