import { z } from 'zod';

export const signInOptionsSchema = z.object({ demoSignIn: z.boolean() });

export type SignInOptions = z.infer<typeof signInOptionsSchema>;
