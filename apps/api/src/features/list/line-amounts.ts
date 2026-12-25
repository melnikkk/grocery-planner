import type { Need, Quantity } from '@grocery-planner/shared';
import type { listItems } from '../../db/schema';

export type LineRow = typeof listItems.$inferSelect;

export const needOfRow = ({ needG, needMl, needPcs }: LineRow): Need => ({
  g: needG,
  ml: needMl,
  pcs: needPcs,
});

export const coveredOfRow = ({ coveredG, coveredMl, coveredPcs }: LineRow): Need => ({
  g: coveredG,
  ml: coveredMl,
  pcs: coveredPcs,
});

export const needColumns = ({ g, ml, pcs }: Need) => ({ needG: g, needMl: ml, needPcs: pcs });

export const coveredColumns = ({ g, ml, pcs }: Need) => ({
  coveredG: g,
  coveredMl: ml,
  coveredPcs: pcs,
});

export const customQuantityOf = ({ customAmount, customUnit }: LineRow): Quantity | null =>
  customAmount === null || customUnit === null ? null : { amount: customAmount, unit: customUnit };

export const packOf = ({ packAmount, packUnit }: LineRow): Quantity | null =>
  packAmount === null || packUnit === null ? null : { amount: packAmount, unit: packUnit };
