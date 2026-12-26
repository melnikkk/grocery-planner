import type { RecipeOverview, RecipeSummary } from '@grocery-planner/shared';
import { useState, type RefObject } from 'react';
import { countText } from '@/shared/count-text';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { LinkRow } from '@/shared/ui/link-row';
import { NameSearch } from '@/shared/ui/name-search';
import { SpokenPause } from '@/shared/ui/spoken-pause';
import { useDeleteRecipe } from '../queries';
import { RecipeActions } from './recipe-actions';

interface RecipeListProps {
  recipes: ReadonlyArray<RecipeOverview>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onAddToMenu: (recipe: RecipeSummary) => void;
}

export const RecipeList = ({ recipes, fallbackFocusRef, onAddToMenu }: RecipeListProps) => {
  const { mutateAsync } = useDeleteRecipe();
  const { announce, liveRegion } = useAnnouncer();
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | undefined>();
  // Someone else can delete the recipe whose actions are open.
  const open = recipes.find((recipe) => recipe.id === openId);
  const close = (): void => {
    setOpenId(undefined);
  };

  return (
    <>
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
              <LinkRow
                key={recipe.id}
                to={`/recipes/${recipe.id}`}
                actionsLabel={`More actions for ${recipe.name}`}
                onActions={() => {
                  setOpenId(recipe.id);
                }}
              >
                <span className="block">{recipe.name}</span>
                <SpokenPause />
                <span className="block text-sm font-normal text-muted-foreground">
                  {countText(recipe.portions, 'portion')} ·{' '}
                  {countText(recipe.ingredientCount, 'ingredient')}
                </span>
              </LinkRow>
            ))}
          </ul>
        )}
      </NameSearch>
      {open !== undefined && (
        <RecipeActions
          recipe={open}
          remove={() => mutateAsync(open.id)}
          onRemoved={() => {
            close();
            announce(`${open.name} was deleted`);
          }}
          onAddToMenu={() => {
            onAddToMenu(open);
          }}
          onClose={close}
          fallbackFocusRef={fallbackFocusRef}
        />
      )}
      {liveRegion}
    </>
  );
};
