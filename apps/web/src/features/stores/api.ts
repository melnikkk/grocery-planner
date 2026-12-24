import {
  listedStoreSchema,
  storeSchema,
  type ListedStore,
  type Store,
  type StoreInput,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

export const fetchStores = (signal: AbortSignal): Promise<Array<ListedStore>> =>
  apiRequest({ path: '/stores', schema: z.array(listedStoreSchema), signal });

export const addStore = (body: StoreInput): Promise<Store> =>
  apiRequest({ path: '/stores', method: 'POST', body, schema: storeSchema });

export const updateStore = ({ id, name }: Store): Promise<Store> =>
  apiRequest({ path: `/stores/${id}`, method: 'PUT', body: { name }, schema: storeSchema });

export const deleteStore = (id: string): Promise<void> =>
  apiRequest({ path: `/stores/${id}`, method: 'DELETE', schema: z.void() });
