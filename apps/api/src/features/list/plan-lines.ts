import {
  listPlacementOf,
  needOf,
  recalculatedLines,
  type IngredientUse,
  type Need,
  type Quantity,
  type Unit,
} from '@grocery-planner/shared';
import type { listItems } from '../../db/schema';
import { needColumns, partsOfRow, type LineRow } from './line-amounts';
import { detailsOf, usualPlacementOf, type ListedProduct } from './product-details';

export interface IngredientUseRow {
  menuId: string;
  productId: string;
  amount: Quantity['amount'] | null;
  unit: Unit | null;
  portions: number;
  recipePortions: number;
}

interface ProductOnMenu {
  menuId: string;
  productId: string;
  // Empty when no dish of the menu needs the product.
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
    const entry = found.get(key) ?? { menuId, productId, uses: [], lines: [] };
    found.set(key, entry);
    return entry;
  };
  for (const { menuId, productId, amount, unit, portions, recipePortions } of uses) {
    entryOf(menuId, productId).uses.push({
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

// A line holding an extra keeps its group, chosen when it was added, unless the product has one.
const copiedFrom = (product: ListedProduct, extra: Need | null) => ({
  ...detailsOf(product),
  ...(extra === null ? listPlacementOf(product) : usualPlacementOf(product)),
});

const planProduct = (
  householdId: string,
  product: ListedProduct,
  { menuId, uses, lines }: ProductOnMenu,
): LinePlan => {
  const menuNeed = uses.length === 0 ? null : needOf(uses);
  const { kept, removed, added } = recalculatedLines(
    menuNeed,
    lines.map((row) => Object.assign(partsOfRow(row), { row })),
  );
  const saved: LinePlan['saved'] = kept.map(({ row, need, isNeeded, extra }) =>
    Object.assign(
      {},
      row,
      // A line that nothing asks for any more keeps what it last showed.
      menuNeed === null && extra === null ? {} : copiedFrom(product, extra),
      needColumns(need),
      { isNeeded },
    ),
  );
  if (added !== null) {
    saved.push({
      householdId,
      menuId,
      productId: product.id,
      ...detailsOf(product),
      ...listPlacementOf(product),
      ...needColumns(added),
    });
  }
  return { saved, removedIds: removed.map(({ row }) => row.id) };
};

// The lines must come oldest first, and the products must include all of the uses and lines.
export const planLines = (
  householdId: string,
  products: ReadonlyArray<ListedProduct>,
  uses: ReadonlyArray<IngredientUseRow>,
  lines: ReadonlyArray<LineRow>,
): LinePlan => {
  const productsById = new Map(products.map((product) => [product.id, product]));
  const plans = productsOnMenus(uses, lines).map((entry) => {
    const product = productsById.get(entry.productId);
    if (product === undefined) {
      throw new Error('A product on a list was not loaded');
    }
    return planProduct(householdId, product, entry);
  });
  return {
    saved: plans.flatMap(({ saved }) => saved),
    removedIds: plans.flatMap(({ removedIds }) => removedIds),
  };
};
