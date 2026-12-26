import type { Product } from '@grocery-planner/shared';
import { noProductsMessage } from '@/features/products/no-products-message';
import { NameSearch } from '@/shared/ui/name-search';

interface IngredientPickerProps {
  products: ReadonlyArray<Product>;
  addedIds: ReadonlySet<string>;
  search: string;
  onSearchChange: (search: string) => void;
  onPick: (product: Product) => void;
}

export const IngredientPicker = ({
  products,
  addedIds,
  search,
  onSearchChange,
  onPick,
}: IngredientPickerProps) => (
  <NameSearch
    items={products}
    noun="product"
    emptyMessage={noProductsMessage}
    search={search}
    onSearchChange={onSearchChange}
  >
    {(found) => (
      <ul className="max-h-[40dvh] divide-y overflow-y-auto border-y empty:hidden">
        {found.map((product) => (
          <li key={product.id}>
            <button
              type="button"
              disabled={addedIds.has(product.id)}
              className="flex min-h-11 w-full items-center justify-between gap-3 px-1 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground disabled:text-muted-foreground"
              onClick={() => {
                onPick(product);
              }}
            >
              <span className="min-w-0 break-words">{product.name}</span>
              {addedIds.has(product.id) && <span className="shrink-0 text-sm">Already added</span>}
            </button>
          </li>
        ))}
      </ul>
    )}
  </NameSearch>
);
