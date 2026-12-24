import type { Recipe } from '@grocery-planner/shared';

export const RecipeDetails = ({ recipe }: { recipe: Recipe }) => (
  <div className="space-y-4 break-words">
    <p>Portions: {recipe.portions}</p>
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">Ingredients</h2>
      <ul className="divide-y border-y">
        {recipe.ingredients.map(({ product, quantity }) => (
          <li key={product.id} className="flex justify-between gap-3 py-3">
            <span className="min-w-0 break-words">{product.name}</span>
            <span className="shrink-0 text-muted-foreground">
              {quantity === null ? 'to taste' : `${quantity.amount} ${quantity.unit}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
    {recipe.note !== null && (
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Note</h2>
        <p className="whitespace-pre-line">{recipe.note}</p>
      </section>
    )}
    {recipe.sourceUrl !== null && (
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Source</h2>
        <a
          href={recipe.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 max-w-full items-center break-all underline underline-offset-4"
        >
          {recipe.sourceUrl}
        </a>
      </section>
    )}
  </div>
);
