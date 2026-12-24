import type { ReactNode } from 'react';
import { Field } from './field';
import { Input } from './input';

interface NameSearchProps<Item> {
  items: ReadonlyArray<Item>;
  noun: string;
  emptyMessage: string;
  search: string;
  onSearchChange: (search: string) => void;
  children: (found: ReadonlyArray<Item>) => ReactNode;
}

export const NameSearch = <Item extends { name: string }>({
  items,
  noun,
  emptyMessage,
  search,
  onSearchChange,
  children,
}: NameSearchProps<Item>) => {
  const part = search.trim().toLocaleLowerCase();
  const found = items.filter((item) => item.name.toLocaleLowerCase().includes(part));

  if (items.length === 0) {
    return <p className="text-muted-foreground">{emptyMessage}</p>;
  }
  return (
    <>
      <Field label={`Search ${noun}s`} error={undefined}>
        {(control) => (
          <Input
            type="search"
            autoComplete="off"
            value={search}
            onChange={(event) => {
              onSearchChange(event.target.value);
            }}
            {...control}
          />
        )}
      </Field>
      {found.length === 0 && (
        <p className="text-muted-foreground">
          No {noun} matches “{search.trim()}”.
        </p>
      )}
      {children(found)}
    </>
  );
};
