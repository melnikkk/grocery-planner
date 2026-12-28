import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate, openShoppingList, typeText } from '../support/pages';
import { withRecipeAndMenu } from '../support/recipe-and-menu';

const days: Record<string, string> = {
  'chromium-pixel': '2064-04-10',
  'webkit-iphone': '2065-04-10',
};

test('a dish warns about an allergy before it is added, in the menu and on the list', async ({
  page,
  baseURL,
}, testInfo) => {
  const suffix = testInfo.project.name;
  const child = `Noa ${suffix}`;
  const cashews = `Cashews ${suffix}`;
  const curry = `Cashew curry ${suffix}`;
  const allergy = `${child}: allergy to ${cashews}`;
  const dislike = `${child}: dislikes ${cashews}`;

  await withRecipeAndMenu(
    { page, baseURL },
    testInfo,
    { name: 'Harmless stew', days },
    async ({ menuId, create, deleteResource }) => {
      const cleanup: Array<string> = [];
      try {
        const productId = await create('/api/products', {
          name: cashews,
          unit: 'g',
          storeId: null,
          buyFresh: false,
          buyOften: false,
          pack: null,
          brandNote: null,
        });
        cleanup.unshift(`/api/products/${productId}`);
        const recipeId = await create('/api/recipes', {
          name: curry,
          portions: 2,
          sourceUrl: '',
          note: '',
          ingredients: [{ productId, quantity: { amount: 100, unit: 'g' } }],
        });
        cleanup.unshift(`/api/recipes/${recipeId}`);
        const personId = await create('/api/people', { name: child });
        cleanup.unshift(`/api/people/${personId}`);
        const restrictionId = await create('/api/restrictions', {
          eater: { kind: 'person', id: personId },
          productId,
          type: 'allergy',
        });

        await page.setViewportSize({ width: 360, height: 740 });
        await page.goto(`/menus/${menuId}`);
        await activate(page.getByRole('button', { name: 'Add dish' }));
        const dialog = page.getByRole('dialog');
        await typeText(dialog.getByRole('searchbox', { name: 'Search recipes' }), curry);
        await expect(dialog.getByText(allergy)).toBeVisible();
        await expectNoAccessibilityViolations(page);
        await activate(dialog.getByRole('button', { name: curry }));
        await expect(dialog).toBeHidden();
        await expect(page.getByText(allergy)).toBeVisible();
        await expectNoAccessibilityViolations(page);

        await openShoppingList(page, menuId);
        await expect(page.getByText(allergy)).toBeVisible();
        const tick = page.getByRole('checkbox', { name: cashews });
        await tick.press('Space');
        await expect(tick).toBeChecked();
        await expect(page.getByText(allergy)).toBeVisible();
        await expectNoAccessibilityViolations(page);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          360,
        );

        const changed = await page.request.patch(`/api/restrictions/${restrictionId}`, {
          data: { type: 'dislike' },
          headers: { Origin: baseURL ?? '' },
        });
        expect(changed.status()).toBe(200);
        await expect(page.getByText(dislike)).toBeVisible();
        await expect(page.getByText(allergy)).toBeHidden();
        await expectNoAccessibilityViolations(page);
      } finally {
        for (const path of cleanup) {
          await deleteResource(path);
        }
      }
    },
  );
});
