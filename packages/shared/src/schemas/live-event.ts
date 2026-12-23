import { z } from 'zod';

const plainTopics = [
  'menus',
  'recipes',
  'products',
  'stores',
  'household',
  'regular-items',
  'restrictions',
] as const;

export const changedEventSchema = z.discriminatedUnion('topic', [
  z.object({ topic: z.literal('list'), menuId: z.uuid() }),
  ...plainTopics.map((topic) => z.object({ topic: z.literal(topic) })),
]);

export type ChangedEvent = z.infer<typeof changedEventSchema>;
export type LiveTopic = ChangedEvent['topic'];
