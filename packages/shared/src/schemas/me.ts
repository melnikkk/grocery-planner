import { z } from 'zod';

const personSchema = z.object({
  id: z.uuid(),
  email: z.string().min(1),
  displayName: z.string().min(1),
});

export const meResponseSchema = z.object({
  user: personSchema,
  household: z.object({
    id: z.uuid(),
    name: z.string().min(1),
    timeZone: z.string().min(1),
  }),
  members: z.array(personSchema),
});

export type MeResponse = z.infer<typeof meResponseSchema>;
