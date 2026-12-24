import { Link } from 'react-router';
import { ProductsSection } from '@/features/products/components/products-section';
import { useStores } from '@/features/stores/queries';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { QueryContent } from '@/shared/ui/query-content';

export const ProductsPage = () => {
  usePageTitle('Products');
  const stores = useStores();

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <Link
        to="/household"
        className="inline-flex min-h-11 items-center underline underline-offset-4"
      >
        Back to household
      </Link>
      <QueryContent query={stores} name="stores">
        {(loaded) => <ProductsSection stores={loaded} />}
      </QueryContent>
    </main>
  );
};
