import type { ChangedEvent } from '@grocery-planner/shared';

export const queryKeys = {
  list: (menuId: string) => ['list', menuId] as const,
  menus: () => ['menus'] as const,
  recipes: () => ['recipes'] as const,
  products: () => ['products'] as const,
  stores: () => ['stores'] as const,
  household: () => ['household'] as const,
  regularItems: () => ['regular-items'] as const,
  restrictions: () => ['restrictions'] as const,
};

export const invalidationKey = (event: ChangedEvent): ReadonlyArray<string> =>
  event.topic === 'list' ? queryKeys.list(event.menuId) : [event.topic];
