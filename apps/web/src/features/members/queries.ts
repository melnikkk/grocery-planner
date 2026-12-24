import { useMutation, useQueryClient } from '@tanstack/react-query';
import { sessionQueryKey } from '@/shared/api/query-keys';
import { addMember, removeMember } from './api';

// The members are part of the session query. It is refreshed here too, because the live
// connection that announces the change may be down.
const useMemberMutation = <Input, Result>(mutationFn: (input: Input) => Promise<Result>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: sessionQueryKey }),
  });
};

export const useAddMember = () => useMemberMutation(addMember);

export const useRemoveMember = () => useMemberMutation(removeMember);
