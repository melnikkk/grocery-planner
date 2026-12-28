import { memberChangeKeys } from '@/shared/api/query-keys';
import { useChange } from '@/shared/api/use-change';
import { addMember, removeMember } from './api';

export const useAddMember = () => useChange(addMember, ...memberChangeKeys);

export const useRemoveMember = () => useChange(removeMember, ...memberChangeKeys);
