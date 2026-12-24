import type { Product } from '@grocery-planner/shared';
import type { ReactNode } from 'react';
import { NameSearch } from '@/shared/ui/name-search';

interface ProductSearchProps {
  products: ReadonlyArray<Product>;
  search: string;
  onSearchChange: (search: string) => void;
  children: (found: ReadonlyArray<Product>) => ReactNode;
}

export const ProductSearch = ({
  products,
  search,
  onSearchChange,
  children,
}: ProductSearchProps) => (
  <NameSearch
    items={products}
    noun="product"
    emptyMessage="No products yet. Add what you buy, so that recipes and shopping lists use the same names."
    search={search}
    onSearchChange={onSearchChange}
  >
    {children}
  </NameSearch>
);
