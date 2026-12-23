import { useState } from 'react';
import { useSession } from '../../auth/session-context';
import { Button } from '../../ui/button';

export const HouseholdPage = () => {
  const { me, signOut } = useSession();
  const [signOutFailed, setSignOutFailed] = useState(false);

  const handleSignOut = (): void => {
    setSignOutFailed(false);
    signOut().catch(() => {
      setSignOutFailed(true);
    });
  };

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Household</h1>
      <p className="text-muted-foreground">Members, stores and products will appear here.</p>
      <p>
        Signed in as <strong>{me.user.displayName}</strong> in {me.household.name}.
      </p>
      {signOutFailed && <p role="alert">Could not sign out. Try again.</p>}
      <Button onClick={handleSignOut}>Sign out</Button>
    </main>
  );
};
