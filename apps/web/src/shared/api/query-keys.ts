import type { ChangedEvent } from '@grocery-planner/shared';

type PlainTopic = Exclude<ChangedEvent['topic'], 'list' | 'household'>;

export const sessionQueryKey = ['session'] as const;

export const isSessionQuery = ({ queryKey }: { queryKey: ReadonlyArray<unknown> }): boolean =>
  queryKey[0] === sessionQueryKey[0];

const lists = ['list'] as const;

export const queryKeys = {
  lists,
  list: (menuId: string) => [...lists, menuId] as const,
  topic: (topic: PlainTopic) => [topic] as const,
};

export const invalidationKey = (event: ChangedEvent): ReadonlyArray<string> => {
  switch (event.topic) {
    case 'list':
      return queryKeys.list(event.menuId);
    case 'household':
      return sessionQueryKey;
    default:
      return queryKeys.topic(event.topic);
  }
};
