import { useRef } from 'react';
import { HouseholdLink } from '@/features/members/components/household-link';
import { ProductsSection } from '@/features/products/components/products-section';
import { useStores } from '@/features/stores/queries';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { PageHeader } from '@/shared/ui/page-header';
import { QueryContent } from '@/shared/ui/query-content';

export const ProductsPage = () => {
  usePageTitle('Products');
  const stores = useStores();
  const headingRef = useRef<HTMLHeadingElement>(null);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <PageHeader title="Products" headingRef={headingRef}>
        <HouseholdLink />
      </PageHeader>
      <QueryContent query={stores} name="stores">
        {(loaded) => <ProductsSection stores={loaded} headingRef={headingRef} />}
      </QueryContent>
    </main>
  );
};
