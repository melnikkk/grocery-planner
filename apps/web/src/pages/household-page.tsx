import { Link } from 'react-router';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { useSession } from '@/auth/session-context';
import { useSignOutAction } from '@/auth/use-sign-out-action';
import { Button, buttonVariants } from '@/shared/ui/button';
import { MembersSection } from '@/features/members/components/members-section';
import { StoresSection } from '@/features/stores/components/stores-section';

export const HouseholdPage = () => {
  usePageTitle('Household');
  const { me, signOut } = useSession();
  const signOutAction = useSignOutAction(signOut);

  return (
    <main className="mx-auto max-w-xl space-y-8 p-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Household</h1>
        <p className="text-lg break-words">{me.household.name}</p>
      </div>
      <MembersSection />
      <StoresSection />
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Products</h2>
        <p className="text-muted-foreground">What you buy, with its usual unit and store.</p>
        <Link to="/household/products" className={buttonVariants({ variant: 'outline' })}>
          Manage products
        </Link>
      </section>
      <section className="space-y-3">
        <p className="break-words">
          Signed in as <strong>{me.user.displayName}</strong>
        </p>
        {signOutAction.failed && <p role="alert">Could not sign out. Try again.</p>}
        <Button variant="outline" onClick={signOutAction.run}>
          Sign out
        </Button>
      </section>
    </main>
  );
};
