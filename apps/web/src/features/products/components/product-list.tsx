import type { Product, Store } from '@grocery-planner/shared';
import { useState } from 'react';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { ListRow } from '@/shared/ui/list-row';

const matches = (product: Product, search: string): boolean =>
  product.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());

const detailsOf = (product: Product, stores: ReadonlyArray<Store>): string =>
  [
    product.unit,
    stores.find((store) => store.id === product.storeId)?.name,
    product.buyFresh ? 'Buy fresh' : undefined,
    product.pack === null ? undefined : `Pack ${product.pack.amount} ${product.pack.unit}`,
    product.brandNote,
  ]
    .filter(Boolean)
    .join(' · ');

interface ProductListProps {
  products: ReadonlyArray<Product>;
  stores: ReadonlyArray<Store>;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export const ProductList = ({ products, stores, onEdit, onDelete }: ProductListProps) => {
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
      {found.length === 0 ? (
        <p className="text-muted-foreground">No product matches “{search.trim()}”.</p>
      ) : (
        <ul className="divide-y border-y">
          {found.map((product) => (
            <ListRow
              key={product.id}
              editLabel={`Edit ${product.name}`}
              onEdit={() => {
                onEdit(product);
              }}
              deleteLabel={`Delete ${product.name}`}
              onDelete={() => {
                onDelete(product);
              }}
            >
              <p className="font-medium">{product.name}</p>
              <p className="text-sm text-muted-foreground">{detailsOf(product, stores)}</p>
            </ListRow>
          ))}
        </ul>
      )}
    </>
  );
};
