import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate, openMenus } from '../support/pages';
import { withRecipeAndMenu } from '../support/recipe-and-menu';

// Both browsers share a household, so each one plans its own days.
const days = { 'chromium-pixel': '2061-03-01', 'webkit-iphone': '2062-03-01' };

test('a menu is copied to a new date without the dish of a deleted recipe', async ({
  baseURL,
  page,
}, testInfo) => {
  await withRecipeAndMenu(
    { page, baseURL },
    testInfo,
    { name: 'Copied stew', days },
    async (made) => {
      const { recipe, recipeId, menuId, create, deleteResource } = made;
      const deletedRecipe = `Forgotten stew ${testInfo.project.name}`;
      const products: Array<{ id: string }> = await (
        await page.request.get('/api/products')
      ).json();
      const deletedId = await create('/api/recipes', {
        name: deletedRecipe,
        portions: 2,
        sourceUrl: '',
        note: '',
        ingredients: [{ productId: products[0]?.id, quantity: null }],
      });
      await create(`/api/menus/${menuId}/dishes`, { recipeId, portions: 3 });
      await create(`/api/menus/${menuId}/dishes`, { recipeId: deletedId });
      await deleteResource(`/api/recipes/${deletedId}`);

      await page.setViewportSize({ width: 360, height: 740 });
      await openMenus(page);
      await page.goto(`/menus/${menuId}`);
      await activate(page.getByRole('button', { name: /^More actions for/ }));
      await activate(page.getByRole('link', { name: 'Copy menu' }));
      await expect(page.getByText(`the recipe was deleted: ${deletedRecipe}.`)).toBeVisible();
      await page.getByLabel('New start date').fill('2063-04-10');
      await expectNoAccessibilityViolations(page);

      await activate(page.getByRole('button', { name: 'Copy', exact: true }));

      await expect(page.getByRole('heading', { level: 1, name: '10 Apr 2063' })).toBeVisible();
      const copyPath = new URL(page.url()).pathname;
      try {
        await expect(page.getByRole('button', { name: `${recipe} 3 portions` })).toBeVisible();
        await expect(page.getByText(deletedRecipe)).toBeHidden();
        await expect(page.getByRole('link', { name: /1 to buy/ })).toBeVisible();
      } finally {
        await deleteResource(`/api${copyPath}`);
      }
    },
  );
});
