import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

export const AddStore = () => {
  const addStore = useMutation({
    mutationFn: () =>
      apiRequest({ path: '/stores', method: 'POST', body: {}, schema: z.unknown() }),
  });
  return (
    <button type="button" onClick={() => addStore.mutate()}>
      Add store
    </button>
  );
};
