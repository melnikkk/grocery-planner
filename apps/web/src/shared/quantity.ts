import type { Unit } from '@grocery-planner/shared';

interface TypedQuantity {
  amount: string;
  unit: Unit;
}

// Phone keyboards offer a comma or a point, depending on the language.
export const toQuantity = ({
  amount,
  unit,
}: TypedQuantity): { amount: number; unit: Unit } | null =>
  amount.trim() === '' ? null : { amount: Number(amount.replace(',', '.')), unit };
