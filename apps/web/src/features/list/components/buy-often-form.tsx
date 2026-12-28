import type { Product, Store } from '@grocery-planner/shared';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { countText } from '@/shared/count-text';
import { toggled } from '@/shared/toggled';
import { Button } from '@/shared/ui/button';
import { CheckRow } from '@/shared/ui/check-row';
import { ErrorMessage } from '@/shared/ui/error-message';
import { SpokenPause } from '@/shared/ui/spoken-pause';
import { severalFailureMessages } from '../save-failure-messages';
import { suggestionDetails } from '../suggestions';

interface BuyOftenFormProps {
  products: ReadonlyArray<Product>;
  listed: ReadonlySet<string>;
  stores: ReadonlyArray<Store>;
  busy: boolean;
  failure: Error | null;
  onAdd: (productIds: Array<string>) => void;
}

export const BuyOftenForm = ({
  products,
  listed,
  stores,
  busy,
  failure,
  onAdd,
}: BuyOftenFormProps) => {
  const [chosenIds, setChosenIds] = useState<ReadonlySet<string>>(new Set());
  // Someone else can add, unmark or delete a product that is chosen here.
  const toAdd = products.map(({ id }) => id).filter((id) => chosenIds.has(id) && !listed.has(id));

  if (products.length === 0) {
    return (
      <p className="text-muted-foreground">
        Nothing here yet. Mark what you buy often in{' '}
        <Link to="/products" className="underline underline-offset-4">
          Products
        </Link>
        , or from the actions of something you added to a list.
      </p>
    );
  }
  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onAdd(toAdd);
      }}
    >
      <ul className="divide-y border-y">
        {products.map((product) => (
          <CheckRow
            key={product.id}
            checked={listed.has(product.id) || chosenIds.has(product.id)}
            disabled={busy || listed.has(product.id)}
            onChange={() => {
              setChosenIds(toggled(chosenIds, product.id));
            }}
          >
            <span className="block font-medium">{product.name}</span>
            <SpokenPause />
            <span className="block text-sm text-muted-foreground">
              {suggestionDetails(product, stores, listed.has(product.id))}
            </span>
          </CheckRow>
        ))}
      </ul>
      {/* Stays in reach while a long list scrolls. */}
      <div className="sticky -bottom-6 -mx-1 space-y-3 bg-popover px-1 py-3">
        {failure !== null && (
          <ErrorMessage>{saveFailureMessage(failure, severalFailureMessages)}</ErrorMessage>
        )}
        <Button type="submit" className="w-full" disabled={busy || toAdd.length === 0}>
          {toAdd.length === 0 ? 'Add' : `Add ${countText(toAdd.length, 'product')}`}
        </Button>
      </div>
    </form>
  );
};
