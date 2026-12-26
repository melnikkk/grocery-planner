import {
  listPlacementOf,
  needOf,
  recalculatedLines,
  type IngredientUse,
  type Quantity,
  type Unit,
} from '@grocery-planner/shared';
import type { listItems } from '../../db/schema';
import { coveredOfRow, needColumns, needOfRow, type LineRow } from './line-amounts';

interface ListedProduct {
  id: string;
  name: string;
  brandNote: string | null;
  packAmount: number | null;
  packUnit: Unit | null;
  storeId: string | null;
  buyFresh: boolean;
}

export interface IngredientUseRow {
  menuId: string;
  product: ListedProduct;
  amount: Quantity['amount'] | null;
  unit: Unit | null;
  portions: number;
  recipePortions: number;
}

interface ProductOnMenu {
  menuId: string;
  productId: string;
  // Null when no dish of the menu needs the product.
  product: ListedProduct | null;
  uses: Array<IngredientUse>;
  lines: Array<LineRow>;
}

interface LinePlan {
  saved: Array<typeof listItems.$inferInsert>;
  removedIds: Array<string>;
}

const productsOnMenus = (
  uses: ReadonlyArray<IngredientUseRow>,
  lines: ReadonlyArray<LineRow>,
): Array<ProductOnMenu> => {
  const found = new Map<string, ProductOnMenu>();
  const entryOf = (menuId: string, productId: string): ProductOnMenu => {
    const key = `${menuId} ${productId}`;
    const entry = found.get(key) ?? { menuId, productId, product: null, uses: [], lines: [] };
    found.set(key, entry);
    return entry;
  };
  for (const { menuId, product, amount, unit, portions, recipePortions } of uses) {
    const entry = entryOf(menuId, product.id);
    entry.product = product;
    entry.uses.push({
      quantity: amount === null || unit === null ? null : { amount, unit },
      portions,
      recipePortions,
    });
  }
  for (const line of lines) {
    if (line.productId !== null) {
      entryOf(line.menuId, line.productId).lines.push(line);
    }
  }
  return [...found.values()];
};

// What every line of a needed product copies from it.
const detailsOf = (product: ListedProduct) => ({
  name: product.name,
  brandNote: product.brandNote,
  packAmount: product.packAmount,
  packUnit: product.packUnit,
  ...listPlacementOf(product),
});

const planProduct = (
  householdId: string,
  { menuId, productId, product, uses, lines }: ProductOnMenu,
): LinePlan => {
  const details = product === null ? null : detailsOf(product);
  const { kept, removed, added } = recalculatedLines(
    details === null ? null : needOf(uses),
    lines.map((row) => ({
      row,
      status: row.status,
      need: needOfRow(row),
      covered: coveredOfRow(row),
      isNeeded: row.isNeeded,
      extra: null,
    })),
  );
  const saved: LinePlan['saved'] = kept.map(({ row, need, isNeeded }) => ({
    ...row,
    ...details,
    ...needColumns(need),
    isNeeded,
  }));
  if (details !== null && added !== null) {
    saved.push({ householdId, menuId, productId, ...details, ...needColumns(added) });
  }
  return { saved, removedIds: removed.map(({ row }) => row.id) };
};

// The lines must come oldest first.
export const planLines = (
  householdId: string,
  uses: ReadonlyArray<IngredientUseRow>,
  lines: ReadonlyArray<LineRow>,
): LinePlan => {
  const plans = productsOnMenus(uses, lines).map((entry) => planProduct(householdId, entry));
  return {
    saved: plans.flatMap(({ saved }) => saved),
    removedIds: plans.flatMap(({ removedIds }) => removedIds),
  };
};
