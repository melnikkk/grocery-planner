import type { RecipeOverview } from '@grocery-planner/shared';
import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { AddToMenuDialog } from '@/features/menus/components/add-to-menu-dialog';
import { HouseholdLink } from '@/features/members/components/household-link';
import { RecipeList } from '@/features/recipes/components/recipe-list';
import { useRecipes } from '@/features/recipes/queries';
import { usePageTitle } from '@/shared/hooks/use-page-title';
import { buttonVariants } from '@/shared/ui/button';
import { FloatingAction } from '@/shared/ui/floating-action';
import { PageHeader } from '@/shared/ui/page-header';
import { QueryContent } from '@/shared/ui/query-content';

export const RecipesPage = () => {
  usePageTitle('Recipes');
  const recipes = useRecipes();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [adding, setAdding] = useState<RecipeOverview | undefined>();

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <PageHeader title="Recipes" headingRef={headingRef}>
        <HouseholdLink />
      </PageHeader>
      <QueryContent query={recipes} name="recipes">
        {(loaded) => (
          <RecipeList recipes={loaded} fallbackFocusRef={headingRef} onAddToMenu={setAdding} />
        )}
      </QueryContent>
      <FloatingAction>
        <Link to="/recipes/new" className={buttonVariants({ size: 'floating' })}>
          <Plus aria-hidden className="size-5" />
          Add recipe
        </Link>
      </FloatingAction>
      {adding !== undefined && (
        <AddToMenuDialog
          recipe={adding}
          fallbackFocusRef={headingRef}
          onClose={() => {
            setAdding(undefined);
          }}
        />
      )}
    </main>
  );
};
