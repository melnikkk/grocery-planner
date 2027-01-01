import { quantityText, type Product, type Store } from '@grocery-planner/shared';

const comparable = (name: string): string => name.trim().toLocaleLowerCase();

export interface Suggestions {
  matches: ReadonlyArray<Product>;
  exact: Product | undefined;
}

// The product with exactly the typed name comes first.
export const suggestionsFor = (products: ReadonlyArray<Product>, typed: string): Suggestions => {
  const part = comparable(typed);
  const matches = part === '' ? [] : products.filter(({ name }) => comparable(name).includes(part));
  const exact = matches.find(({ name }) => comparable(name) === part);
  return {
    matches: matches.toSorted(
      (first, second) => Number(second === exact) - Number(first === exact),
    ),
    exact,
  };
};

const placeOf = (
  { buyFresh, storeId }: Product,
  stores: ReadonlyArray<Store>,
): string | undefined => {
  if (buyFresh) {
    return 'Buy fresh';
  }
  return storeId === null ? 'No store' : stores.find(({ id }) => id === storeId)?.name;
};

export const suggestionDetails = (
  product: Product,
  stores: ReadonlyArray<Store>,
  onList: boolean,
): string =>
  [
    placeOf(product, stores),
    product.pack !== null && `${quantityText(product.pack)} pack`,
    onList && 'On the list',
  ]
    .filter(Boolean)
    .join(', ');
