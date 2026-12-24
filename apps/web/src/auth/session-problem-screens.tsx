import { Button } from '@/shared/ui/button';

interface NotAMemberScreenProps {
  signOutFailed: boolean;
  onSignOut: () => void;
  onCheckAgain: () => void;
}

export const NotAMemberScreen = ({
  signOutFailed,
  onSignOut,
  onCheckAgain,
}: NotAMemberScreenProps) => (
  <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 p-6">
    <h1 className="text-2xl font-semibold">You are not a member of a household</h1>
    <p className="text-muted-foreground">
      You are signed in, but this account has not been added to a household. Ask a member to add
      your email address.
    </p>
    {signOutFailed && <p role="alert">Could not sign out. Try again.</p>}
    <Button onClick={onCheckAgain}>Check again</Button>
    <Button onClick={onSignOut}>Sign out</Button>
  </main>
);

interface UnreachableScreenProps {
  onRetry: () => void;
}

export const UnreachableScreen = ({ onRetry }: UnreachableScreenProps) => (
  <main role="alert" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 p-6">
    <h1 className="text-2xl font-semibold">Cannot reach the server</h1>
    <p className="text-muted-foreground">
      Check your connection and try again. You have not been signed out.
    </p>
    <Button onClick={onRetry}>Try again</Button>
  </main>
);

export const LoadingScreen = () => (
  <main className="mx-auto flex min-h-dvh max-w-xl items-center p-6">
    <output className="text-muted-foreground">Loading…</output>
  </main>
);
