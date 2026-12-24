import { sessionQueryKey } from '@/shared/api/query-keys';
import { useChange } from '@/shared/api/use-change';
import { addMember, removeMember } from './api';

// The members are part of the session query.
export const useAddMember = () => useChange(addMember, sessionQueryKey);

export const useRemoveMember = () => useChange(removeMember, sessionQueryKey);
