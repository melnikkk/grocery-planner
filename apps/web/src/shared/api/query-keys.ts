import type { ChangedEvent } from '@grocery-planner/shared';

type PlainTopic = Exclude<ChangedEvent['topic'], 'list' | 'household'>;

export const sessionQueryKey = ['session'] as const;

export const isSessionQuery = ({ queryKey }: { queryKey: ReadonlyArray<unknown> }): boolean =>
  queryKey[0] === sessionQueryKey[0];

const lists = ['list'] as const;

export const queryKeys = {
  // Under the menus topic, so that a change of the menus refreshes it too.
  menuList: ['menus', 'list'] as const,
  lists,
  list: (menuId: string) => [...lists, menuId] as const,
  topic: (topic: PlainTopic) => [topic] as const,
};

// What a change of the products touches: stores count them, and recipes and restrictions show
// their names.
export const productChangeKeys = [
  queryKeys.topic('products'),
  queryKeys.topic('stores'),
  queryKeys.topic('recipes'),
  queryKeys.topic('restrictions'),
];

// The members are part of the session query, and are listed with their restrictions.
export const memberChangeKeys = [sessionQueryKey, queryKeys.topic('restrictions')];

export const invalidationKeys = (event: ChangedEvent): ReadonlyArray<ReadonlyArray<string>> => {
  switch (event.topic) {
    case 'list':
      // The list of menus shows how far each shopping is.
      return [queryKeys.list(event.menuId), queryKeys.menuList];
    case 'household':
      return memberChangeKeys;
    default:
      return [queryKeys.topic(event.topic)];
  }
};
