import { useSession } from '../../auth/session-context';
import { useSignOutAction } from '../../auth/use-sign-out-action';
import { Button } from '../../ui/button';

export const HouseholdPage = () => {
  const { me, signOut } = useSession();
  const signOutAction = useSignOutAction(signOut);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Household</h1>
      <p className="text-muted-foreground">Members, stores and products will appear here.</p>
      <p>
        Signed in as <strong>{me.user.displayName}</strong> in {me.household.name}.
      </p>
      {signOutAction.failed && <p role="alert">Could not sign out. Try again.</p>}
      <Button onClick={signOutAction.run}>Sign out</Button>
    </main>
  );
};
