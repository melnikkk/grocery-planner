import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { signOut as requestSignOut } from './auth-api';
import { SessionContext, type SessionValue } from './session-context';
import { LoadingScreen, NotAMemberScreen, UnreachableScreen } from './session-problem-screens';
import { clearUserData, fetchSession, sessionQueryKey } from './session-queries';
import { SignInScreen } from './sign-in-screen';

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
  const [signOutFailed, setSignOutFailed] = useState(false);
  const hasAccess = state?.kind === 'member';

  useEffect(() => {
    if (state !== undefined && !hasAccess) {
      clearUserData(queryClient);
    }
  }, [state, hasAccess, queryClient]);

  const signOut = useMemo(
    () => async (): Promise<void> => {
      await requestSignOut();
      clearUserData(queryClient);
      await refetch();
    },
    [queryClient, refetch],
  );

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
        signOutFailed={signOutFailed}
        onSignOut={() => {
          setSignOutFailed(false);
          signOut().catch(() => {
            setSignOutFailed(true);
          });
        }}
        onCheckAgain={() => void refetch()}
      />
    );
  }
  if (session.isError) {
    return <UnreachableScreen onRetry={() => void refetch()} />;
  }
  return <LoadingScreen />;
};
