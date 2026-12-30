import type { MenuSummary } from '@grocery-planner/shared';

// The menus are listed newest first by start date, so the last one not ended starts first.
// An ended list is still offered when there is no other, so that its trip can be finished.
export const menuToShop = (
  menus: ReadonlyArray<MenuSummary>,
  lastUsedId: string | null,
): MenuSummary | undefined =>
  menus.find((menu) => menu.id === lastUsedId && !menu.ended) ??
  menus.findLast((menu) => !menu.ended) ??
  menus[0];
