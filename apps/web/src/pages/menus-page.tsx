import { Plus } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router';
import { HouseholdLink } from '@/features/members/components/household-link';
import { MenuList } from '@/features/menus/components/menu-list';
import { useMenus } from '@/features/menus/queries';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { buttonVariants } from '@/shared/ui/button';
import { FloatingAction } from '@/shared/ui/floating-action';
import { PageHeader } from '@/shared/ui/page-header';
import { QueryContent } from '@/shared/ui/query-content';

export const MenusPage = () => {
  usePageTitle('Menus');
  const menus = useMenus();
  const headingRef = useRef<HTMLHeadingElement>(null);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <PageHeader title="Menus" headingRef={headingRef}>
        <HouseholdLink />
      </PageHeader>
      <QueryContent query={menus} name="menus">
        {(loaded) => <MenuList menus={loaded} fallbackFocusRef={headingRef} />}
      </QueryContent>
      <FloatingAction>
        <Link to="/menus/new" className={buttonVariants({ size: 'floating' })}>
          <Plus aria-hidden className="size-5" />
          Add menu
        </Link>
      </FloatingAction>
    </main>
  );
};
