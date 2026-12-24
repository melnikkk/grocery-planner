import { z } from 'zod';

export const storeInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(100, 'This name is too long'),
});

export type StoreInput = z.infer<typeof storeInputSchema>;

export const storeSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
});

export type Store = z.infer<typeof storeSchema>;

export const listedStoreSchema = storeSchema.extend({ productCount: z.int().nonnegative() });

export type ListedStore = z.infer<typeof listedStoreSchema>;
