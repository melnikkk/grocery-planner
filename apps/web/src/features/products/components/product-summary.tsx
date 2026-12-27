import type { Product, Store } from '@grocery-planner/shared';
import { SpokenPause } from '@/shared/ui/spoken-pause';

interface ProductSummaryProps {
  product: Product;
  stores: ReadonlyArray<Store>;
}

export const ProductSummary = ({ product, stores }: ProductSummaryProps) => {
  const storeName = stores.find((store) => store.id === product.storeId)?.name;
  // A product to buy fresh needs no store: its group on the list is already decided.
  const lacksStore = product.storeId === null && !product.buyFresh;
  const otherDetails = [
    product.buyFresh && 'Buy fresh',
    product.buyOften && 'Buy often',
    product.pack !== null && `Pack ${product.pack.amount} ${product.pack.unit}`,
    product.brandNote,
  ].filter(Boolean);

  return (
    <>
      <span className="block font-medium">{product.name}</span>
      <SpokenPause />
      <span className="block text-sm text-muted-foreground">
        {product.unit}
        {storeName !== undefined && ` · ${storeName}`}
        {lacksStore && (
          <>
            {' · '}
            <span className="font-medium text-amber-800">No store</span>
          </>
        )}
        {otherDetails.map((detail) => ` · ${detail}`).join('')}
      </span>
    </>
  );
};
