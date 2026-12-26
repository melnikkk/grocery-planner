import type { ReactNode } from 'react';
import { NameSearchField } from './name-search-field';
import { NameSearchResults } from './name-search-results';

interface NameSearchProps<Item> {
  items: ReadonlyArray<Item>;
  noun: string;
  emptyMessage: string;
  search: string;
  onSearchChange: (search: string) => void;
  children: (found: ReadonlyArray<Item>) => ReactNode;
}

export const NameSearch = <Item extends { name: string }>({
  onSearchChange,
  ...results
}: NameSearchProps<Item>) => (
  <>
    {results.items.length > 0 && (
      <NameSearchField
        noun={results.noun}
        search={results.search}
        onSearchChange={onSearchChange}
      />
    )}
    <NameSearchResults {...results} />
  </>
);
