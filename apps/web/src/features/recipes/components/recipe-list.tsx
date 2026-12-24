import type { RecipeSummary } from '@grocery-planner/shared';
import { Link } from 'react-router';

export const RecipeList = ({ recipes }: { recipes: ReadonlyArray<RecipeSummary> }) => {
  if (recipes.length === 0) {
    return (
      <p className="text-muted-foreground">
        No recipes yet. Save the dishes you cook, so that menus and shopping lists can use them.
      </p>
    );
  }
  return (
    <ul className="divide-y border-y">
      {recipes.map((recipe) => (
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
  );
};
