import {
  productSchema,
  type BulkProductChange,
  type Product,
  type ProductInput,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

export const fetchProducts = (signal: AbortSignal): Promise<Array<Product>> =>
  apiRequest({ path: '/products', schema: z.array(productSchema), signal });

export const addProduct = (body: ProductInput): Promise<Product> =>
  apiRequest({ path: '/products', method: 'POST', body, schema: productSchema });

interface ProductUpdate {
  id: string;
  input: ProductInput;
}

export const updateProduct = ({ id, input }: ProductUpdate): Promise<Product> =>
  apiRequest({ path: `/products/${id}`, method: 'PUT', body: input, schema: productSchema });

export const changeProducts = (body: BulkProductChange): Promise<void> =>
  apiRequest({ path: '/products/bulk', method: 'PATCH', body, schema: z.void() });

export const deleteProduct = (id: string): Promise<void> =>
  apiRequest({ path: `/products/${id}`, method: 'DELETE', schema: z.void() });
