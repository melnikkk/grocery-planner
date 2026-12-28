import { Button } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';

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
    {signOutFailed && <ErrorMessage>Could not sign out. Try again.</ErrorMessage>}
    <Button onClick={onCheckAgain}>Check again</Button>
    <Button variant="outline" onClick={onSignOut}>
      Sign out
    </Button>
  </main>
);
