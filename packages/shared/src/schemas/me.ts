import { z } from 'zod';
import { memberSchema } from './members';

export const meResponseSchema = z.object({
  user: z.object({
    id: z.uuid(),
    email: z.string().min(1),
    displayName: z.string().min(1),
  }),
  household: z.object({
    id: z.uuid(),
    name: z.string().min(1),
    timeZone: z.string().min(1),
  }),
  members: z.array(memberSchema),
});

export type MeResponse = z.infer<typeof meResponseSchema>;
