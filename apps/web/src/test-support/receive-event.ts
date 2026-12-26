import type { ChangedEvent } from '@grocery-planner/shared';
import type { QueryClient } from '@tanstack/react-query';
import { act } from '@testing-library/react';
import { invalidationKeys } from '@/shared/api/query-keys';

// What the live updates do with an event from the server.
export const receiveEvent = async (client: QueryClient, event: ChangedEvent): Promise<void> => {
  await act(() =>
    Promise.all(invalidationKeys(event).map((queryKey) => client.invalidateQueries({ queryKey }))),
  );
};
