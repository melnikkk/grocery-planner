import type { ReactNode } from 'react';

interface NameSearchResultsProps<Item> {
  items: ReadonlyArray<Item>;
  noun: string;
  emptyMessage: string;
  search: string;
  children: (found: ReadonlyArray<Item>) => ReactNode;
}

export const NameSearchResults = <Item extends { name: string }>({
  items,
  noun,
  emptyMessage,
  search,
  children,
}: NameSearchResultsProps<Item>) => {
  const part = search.trim().toLocaleLowerCase();
  const found = items.filter((item) => item.name.toLocaleLowerCase().includes(part));

  if (items.length === 0) {
    return <p className="text-muted-foreground">{emptyMessage}</p>;
  }
  return (
    <>
      {found.length === 0 && (
        <p className="text-muted-foreground">
          No {noun} matches “{search.trim()}”.
        </p>
      )}
      {children(found)}
    </>
  );
};
