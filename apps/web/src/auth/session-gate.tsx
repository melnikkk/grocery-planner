import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { sessionQueryKey } from '@/shared/api/query-keys';
import { signOut as requestSignOut } from './auth-api';
import { LoadingScreen } from './loading-screen';
import { NotAMemberScreen } from './not-a-member-screen';
import { SessionContext, type SessionValue } from './session-context';
import { clearUserData, fetchSession } from './session-queries';
import { SignInScreen } from './sign-in-screen';
import { UnreachableScreen } from './unreachable-screen';
import { useSignOutAction } from './use-sign-out-action';

interface SessionGateProps {
  children: ReactNode;
}

export const SessionGate = ({ children }: SessionGateProps) => {
  const queryClient = useQueryClient();
  const session = useQuery({
    queryKey: sessionQueryKey,
    queryFn: ({ signal }) => fetchSession(signal),
    retry: false,
  });
  const { data: state, refetch } = session;
  const hasAccess = state?.kind === 'member';

  useEffect(() => {
    if (state !== undefined && !hasAccess) {
      clearUserData(queryClient);
    }
  }, [state, hasAccess, queryClient]);

  const signOut = useCallback(async (): Promise<void> => {
    await requestSignOut();
    clearUserData(queryClient);
    await refetch();
  }, [queryClient, refetch]);
  const signOutAction = useSignOutAction(signOut);

  const value = useMemo<SessionValue | undefined>(
    () => (state?.kind === 'member' ? { me: state.me, signOut } : undefined),
    [state, signOut],
  );

  if (value !== undefined) {
    return <SessionContext value={value}>{children}</SessionContext>;
  }
  if (state?.kind === 'signed-out') {
    return <SignInScreen onSignedIn={() => void refetch()} />;
  }
  if (state?.kind === 'not-a-member') {
    return (
      <NotAMemberScreen
        signOutFailed={signOutAction.failed}
        onSignOut={signOutAction.run}
        onCheckAgain={() => void refetch()}
      />
    );
  }
  if (session.isError) {
    return <UnreachableScreen onRetry={() => void refetch()} />;
  }
  return <LoadingScreen />;
};
