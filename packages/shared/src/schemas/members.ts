import { z } from 'zod';

export const memberEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address').max(254, 'This email address is too long'));

export const addMemberRequestSchema = z.object({ email: memberEmailSchema });

export type AddMemberRequest = z.infer<typeof addMemberRequestSchema>;

export const memberSchema = z.object({
  id: z.uuid(),
  email: z.string().min(1),
  displayName: z.string().min(1),
});

export type Member = z.infer<typeof memberSchema>;
