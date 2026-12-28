import { Link } from 'react-router';
import { useSession } from '@/auth/session-context';
import { useSignOutAction } from '@/auth/use-sign-out-action';
import { MembersSection } from '@/features/members/components/members-section';
import { LookSection } from '@/features/theme/components/look-section';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { Button, buttonVariants } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';

export const HouseholdPage = () => {
  usePageTitle('Household');
  const { me, signOut } = useSession();
  const signOutAction = useSignOutAction(signOut);

  return (
    <main className="mx-auto max-w-xl space-y-8 p-6">
      <div className="space-y-1">
        <Link
          to="/menus"
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          Back to menus
        </Link>
        <h1 className="text-2xl font-semibold break-words">{me.household.name}</h1>
      </div>
      <MembersSection />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Food</h2>
        <Link to="/household/restrictions" className={buttonVariants({ variant: 'outline' })}>
          Allergies and dislikes
        </Link>
      </section>
      <LookSection />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Account</h2>
        <div>
          <p className="break-words">
            Signed in as <strong>{me.user.displayName}</strong>
          </p>
          <p className="text-sm break-words text-muted-foreground">{me.user.email}</p>
        </div>
        {signOutAction.failed && <ErrorMessage>Could not sign out. Try again.</ErrorMessage>}
        <Button variant="outline" onClick={signOutAction.run}>
          Sign out
        </Button>
      </section>
    </main>
  );
};
