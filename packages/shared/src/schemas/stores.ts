import { z } from 'zod';
import { nameSchema } from './name';

export const storeInputSchema = z.object({
  name: nameSchema,
});

export type StoreInput = z.infer<typeof storeInputSchema>;

export const storeSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
});

export type Store = z.infer<typeof storeSchema>;

export const listedStoreSchema = storeSchema.extend({ productCount: z.int().nonnegative() });

export type ListedStore = z.infer<typeof listedStoreSchema>;
