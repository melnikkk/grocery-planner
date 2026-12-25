import { Link } from 'react-router';
import { StoresSection } from '@/features/stores/components/stores-section';
import { usePageTitle } from '@/shared/hooks/use-page-title';

export const StoresPage = () => {
  usePageTitle('Stores');

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <Link
        to="/products"
        className="inline-flex min-h-11 items-center underline underline-offset-4"
      >
        Back to products
      </Link>
      <StoresSection />
    </main>
  );
};
