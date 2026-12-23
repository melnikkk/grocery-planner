import type { ChangedEvent } from '@grocery-planner/shared';

type PlainTopic = Exclude<ChangedEvent['topic'], 'list'>;

export const queryKeys = {
  list: (menuId: string) => ['list', menuId] as const,
  topic: (topic: PlainTopic) => [topic] as const,
};

export const invalidationKey = (event: ChangedEvent): ReadonlyArray<string> =>
  event.topic === 'list' ? queryKeys.list(event.menuId) : queryKeys.topic(event.topic);
