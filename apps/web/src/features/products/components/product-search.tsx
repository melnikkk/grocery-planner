import type { Product } from '@grocery-planner/shared';
import type { ReactNode } from 'react';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';

const matches = (product: Product, search: string): boolean =>
  product.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());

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
}: ProductSearchProps) => {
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
              onSearchChange(event.target.value);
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
