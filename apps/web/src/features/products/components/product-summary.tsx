import type { Product, Store } from '@grocery-planner/shared';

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

interface ProductSummaryProps {
  product: Product;
  stores: ReadonlyArray<Store>;
}

export const ProductSummary = ({ product, stores }: ProductSummaryProps) => (
  <>
    <span className="block font-medium">{product.name}</span>
    <span className="block text-sm text-muted-foreground">{detailsOf(product, stores)}</span>
  </>
);
