import type { Product, Store } from '@grocery-planner/shared';
import { ListRow } from '@/shared/ui/list-row';
import { ProductSummary } from './product-summary';

interface ProductListProps {
  products: ReadonlyArray<Product>;
  stores: ReadonlyArray<Store>;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export const ProductList = ({ products, stores, onEdit, onDelete }: ProductListProps) => (
  <ul className="divide-y border-y empty:hidden">
    {products.map((product) => (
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
        <ProductSummary product={product} stores={stores} />
      </ListRow>
    ))}
  </ul>
);
