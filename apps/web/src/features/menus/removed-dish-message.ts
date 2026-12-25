import type { MenuDish } from '@grocery-planner/shared';

interface RemovedDishMessage {
  title: string;
  // Why the dish cannot be put back. Without it, it can.
  explanation?: string;
}

export const removedDishMessage = ({ recipe }: MenuDish): RemovedDishMessage => ({
  title: `${recipe.name} was removed`,
  ...(recipe.deleted && {
    explanation: 'It cannot be put back, because its recipe was deleted.',
  }),
});
