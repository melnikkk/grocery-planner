import type { Product, Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { QueryContent } from '@/shared/ui/query-content';
import { suggestionDetails, suggestionsFor } from '../suggestions';
import { SuggestionButton } from './suggestion-button';

interface ProductSuggestionsProps {
  typed: string;
  products: UseQueryResult<ReadonlyArray<Product>>;
  stores: ReadonlyArray<Store>;
  listed: ReadonlySet<string>;
  saving: boolean;
  onChoose: (product: Product) => void;
  onAddOnce: () => void;
  onSave: () => void;
}

export const ProductSuggestions = ({
  typed,
  products,
  stores,
  listed,
  saving,
  onChoose,
  onAddOnce,
  onSave,
}: ProductSuggestionsProps) => {
  const { matches, exact } = suggestionsFor(products.data ?? [], typed);
  const name = typed.trim();

  return (
    <fieldset className="min-h-0 min-w-0 space-y-2 overflow-y-auto p-1">
      <legend className="sr-only">Suggestions</legend>
      <QueryContent query={products} name="products">
        {() =>
          matches.map((product) => (
            <SuggestionButton
              key={product.id}
              title={product.name}
              detail={suggestionDetails(product, stores, listed.has(product.id))}
              saving={saving}
              onClick={() => {
                onChoose(product);
              }}
            />
          ))
        }
      </QueryContent>
      {exact === undefined && (
        <SuggestionButton
          title={`Add “${name}” just once`}
          detail="Enter does this"
          saving={saving}
          onClick={onAddOnce}
        />
      )}
      {exact === undefined && products.data !== undefined && (
        <SuggestionButton
          title={`Add “${name}” and save to Products`}
          detail="Find it here next time"
          saving={saving}
          onClick={onSave}
        />
      )}
    </fieldset>
  );
};
