import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { demoUser } from '@grocery-planner/shared';
import { ApiClientError } from '@/shared/api/api-client-error';
import { Button } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';
import { signInWithPassword, startGoogleSignIn } from './auth-api';
import { navigateTo } from './navigate';
import { fetchSignInOptions, signInOptionsQueryKey } from './session-queries';

const refusalMessages: Record<string, string> = {
  not_a_member:
    'This Google account has not been added to a household. Ask a member to add your email address, then try again.',
  email_not_verified: 'Google has not verified the email address of this account.',
};

const genericRefusal = 'Signing in did not work. Please try again.';

const takeRefusalFromAddress = (): string | undefined => {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('error');
  if (code === null) {
    return undefined;
  }
  url.searchParams.delete('error');
  url.searchParams.delete('error_description');
  window.history.replaceState(window.history.state, '', url);
  return refusalMessages[code] ?? genericRefusal;
};

interface SignInScreenProps {
  onSignedIn: () => void;
}

export const SignInScreen = ({ onSignedIn }: SignInScreenProps) => {
  const [message, setMessage] = useState<string | undefined>(takeRefusalFromAddress);
  const [busy, setBusy] = useState(false);
  const options = useQuery({
    queryKey: signInOptionsQueryKey,
    queryFn: ({ signal }) => fetchSignInOptions(signal),
  });

  const signInWithGoogle = async (): Promise<void> => {
    setBusy(true);
    setMessage(undefined);
    try {
      navigateTo(await startGoogleSignIn(window.location.pathname));
    } catch {
      setMessage('Google sign-in is not available right now.');
      setBusy(false);
    }
  };

  const signInAsDemoUser = async (): Promise<void> => {
    setBusy(true);
    setMessage(undefined);
    try {
      await signInWithPassword(demoUser.email, demoUser.password);
    } catch (error) {
      setBusy(false);
      setMessage(
        (error instanceof ApiClientError ? refusalMessages[error.code] : undefined) ??
          'The demo sign-in did not work. Run pnpm db:seed and try again.',
      );
      return;
    }
    setBusy(false);
    onSignedIn();
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Grocery Planner</h1>
      <p className="text-muted-foreground">Sign in to plan menus and share a shopping list.</p>
      {message !== undefined && (
        <ErrorMessage className="rounded-md border border-destructive p-3">{message}</ErrorMessage>
      )}
      <div className="flex flex-col gap-3">
        <Button disabled={busy} onClick={() => void signInWithGoogle()}>
          Continue with Google
        </Button>
        {options.data?.demoSignIn === true && (
          <Button variant="outline" disabled={busy} onClick={() => void signInAsDemoUser()}>
            Continue as demo user
          </Button>
        )}
      </div>
    </main>
  );
};
