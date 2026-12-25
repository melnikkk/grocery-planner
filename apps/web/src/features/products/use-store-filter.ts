import type { Product } from '@grocery-planner/shared';
import { useSearchParams } from 'react-router';

// Stands for the products without a store. Store ids are UUIDs, so none is the same.
export const noStore = 'none';

// The choice is in the URL, so that it is personal and survives a refresh.
export const useStoreFilter = () => {
  const [searchParams] = useSearchParams();
  const chosen = searchParams.get('store');
  const inStore = (products: ReadonlyArray<Product>): ReadonlyArray<Product> =>
    chosen === null
      ? products
      : products.filter((product) => (product.storeId ?? noStore) === chosen);
  return { chosen, inStore };
};
