import type { Product } from '@grocery-planner/shared';
import { useState, type ReactNode } from 'react';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';

const matches = (product: Product, search: string): boolean =>
  product.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());

interface ProductSearchProps {
  products: ReadonlyArray<Product>;
  children: (found: ReadonlyArray<Product>) => ReactNode;
}

export const ProductSearch = ({ products, children }: ProductSearchProps) => {
  const [search, setSearch] = useState('');
  const found = products.filter((product) => matches(product, search));

  if (products.length === 0) {
    return (
      <p className="text-muted-foreground">
        No products yet. Add what you buy, so that recipes and shopping lists use the same names.
      </p>
    );
  }
  return (
    <>
      <Field label="Search products" error={undefined}>
        {(control) => (
          <Input
            type="search"
            autoComplete="off"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
            {...control}
          />
        )}
      </Field>
      {found.length === 0 && (
        <p className="text-muted-foreground">No product matches “{search.trim()}”.</p>
      )}
      {children(found)}
    </>
  );
};
