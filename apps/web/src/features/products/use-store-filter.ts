import type { Product } from '@grocery-planner/shared';
import { useSearchParams } from 'react-router';

// The choice is in the URL, so that it is personal and survives a refresh.
export const useStoreFilter = () => {
  const [searchParams] = useSearchParams();
  const chosen = searchParams.get('store');
  const inStore = (products: ReadonlyArray<Product>): ReadonlyArray<Product> =>
    chosen === null ? products : products.filter((product) => product.storeId === chosen);
  return { chosen, inStore };
};
