import type { Product, Store } from '@grocery-planner/shared';
import { OpenRow } from '@/shared/ui/open-row';
import { ProductSummary } from './product-summary';

interface ProductListProps {
  products: ReadonlyArray<Product>;
  stores: ReadonlyArray<Store>;
  onOpen: (product: Product) => void;
}

export const ProductList = ({ products, stores, onOpen }: ProductListProps) => (
  <ul className="divide-y border-y empty:hidden">
    {products.map((product) => (
      <OpenRow
        key={product.id}
        onOpen={() => {
          onOpen(product);
        }}
      >
        <ProductSummary product={product} stores={stores} />
      </OpenRow>
    ))}
  </ul>
);
