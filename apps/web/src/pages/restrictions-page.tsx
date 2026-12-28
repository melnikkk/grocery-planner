import { Link } from 'react-router';
import { RestrictionsSection } from '@/features/restrictions/components/restrictions-section';
import { usePageTitle } from '@/shared/hooks/use-page-title';

export const RestrictionsPage = () => {
  usePageTitle('Allergies and dislikes');

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <Link
        to="/household"
        className="inline-flex min-h-11 items-center underline underline-offset-4"
      >
        Back to household
      </Link>
      <RestrictionsSection />
    </main>
  );
};
