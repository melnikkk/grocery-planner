import { meResponseSchema, signInOptionsSchema, type MeResponse } from '@grocery-planner/shared';
import type { QueryClient } from '@tanstack/react-query';
import { ApiClientError } from '@/shared/api/api-client-error';
import { apiRequest } from '@/shared/api/client';
import { sessionQueryKey } from '@/shared/api/query-keys';

export const signInOptionsQueryKey = ['sign-in-options'] as const;

export type SessionState =
  | { kind: 'member'; me: MeResponse }
  | { kind: 'signed-out' }
  | { kind: 'not-a-member' };

export const fetchSignInOptions = (signal: AbortSignal) =>
  apiRequest({ path: '/sign-in-options', schema: signInOptionsSchema, signal });

export const fetchSession = async (signal: AbortSignal): Promise<SessionState> => {
  try {
    return {
      kind: 'member',
      me: await apiRequest({ path: '/me', schema: meResponseSchema, signal }),
    };
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) {
      return { kind: 'signed-out' };
    }
    if (error instanceof ApiClientError && error.status === 403 && error.code === 'NOT_A_MEMBER') {
      return { kind: 'not-a-member' };
    }
    throw error;
  }
};

export const losesAccess = (error: unknown): boolean =>
  error instanceof ApiClientError &&
  (error.status === 401 || (error.status === 403 && error.code === 'NOT_A_MEMBER'));

const keptKeys: ReadonlySet<unknown> = new Set([sessionQueryKey[0], signInOptionsQueryKey[0]]);

export const clearUserData = (queryClient: QueryClient): void => {
  queryClient.removeQueries({ predicate: (query) => !keptKeys.has(query.queryKey[0]) });
};
