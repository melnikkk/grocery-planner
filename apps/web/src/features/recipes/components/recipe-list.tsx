import type { RecipeSummary } from '@grocery-planner/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { NameSearch } from '@/shared/ui/name-search';

export const RecipeList = ({ recipes }: { recipes: ReadonlyArray<RecipeSummary> }) => {
  const [search, setSearch] = useState('');

  return (
    <NameSearch
      items={recipes}
      noun="recipe"
      emptyMessage="No recipes yet. Save the dishes you cook, so that menus and shopping lists can use them."
      search={search}
      onSearchChange={setSearch}
    >
      {(found) => (
        <ul className="divide-y border-y empty:hidden">
          {found.map((recipe) => (
            <li key={recipe.id}>
              <Link
                to={`/recipes/${recipe.id}`}
                className="flex min-h-14 items-center py-2 font-medium underline-offset-4 hover:underline"
              >
                <span className="min-w-0 break-words">{recipe.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </NameSearch>
  );
};
