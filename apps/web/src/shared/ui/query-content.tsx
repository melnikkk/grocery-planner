import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Button } from './button';

interface QueryContentProps<Data> {
  query: UseQueryResult<Data>;
  name: string;
  children: (data: Data) => ReactNode;
}

export const QueryContent = <Data,>({ query, name, children }: QueryContentProps<Data>) => {
  if (query.data !== undefined) {
    return children(query.data);
  }
  if (query.isError) {
    return (
      <div role="alert" className="space-y-3">
        <p className="text-destructive">
          Could not load the {name}. Check your connection and try again.
        </p>
        <Button type="button" variant="outline" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  return <p className="text-muted-foreground">Loading the {name}…</p>;
};
