import { memberSchema, type AddMemberRequest, type Member } from '@grocery-planner/shared';
import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

export const addMember = (body: AddMemberRequest): Promise<Member> =>
  apiRequest({ path: '/members', method: 'POST', body, schema: memberSchema });

export const removeMember = (id: string): Promise<void> =>
  apiRequest({ path: `/members/${id}`, method: 'DELETE', schema: z.void() });
