import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate } from '../support/pages';
import { withRecipeAndMenu } from '../support/recipe-and-menu';

const days: Record<string, string> = {
  'chromium-pixel': '2045-02-02',
  'webkit-iphone': '2046-03-03',
};

const failedRemovalDays: Record<string, string> = {
  'chromium-pixel': '2049-06-06',
  'webkit-iphone': '2050-07-07',
};

test('a dish whose recipe was deleted is removed only after a confirmation', async ({
  baseURL,
  page,
}, testInfo) => {
  await withRecipeAndMenu(
    { page, baseURL },
    testInfo,
    { name: 'Forgotten stew', days },
    async ({ recipe, recipeId, menuId, create, deleteResource }) => {
      await create(`/api/menus/${menuId}/dishes`, { recipeId });
      expect((await deleteResource(`/api/recipes/${recipeId}`)).ok()).toBe(true);

      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto(`/menus/${menuId}`);
      const dish = page.getByRole('button', { name: `${recipe} 2 portions` });
      const remove = page.getByRole('dialog').getByRole('button', { name: 'Remove from menu' });
      const confirmation = page.getByRole('alertdialog', {
        name: `Remove ${recipe} from the menu?`,
      });

      await activate(dish);
      await activate(remove);
      await expect(confirmation).toContainText('It cannot be put back');
      await expectNoAccessibilityViolations(page);
      await activate(confirmation.getByRole('button', { name: 'Cancel' }));
      await expect(dish).toBeFocused();

      await activate(dish);
      await activate(remove);
      await activate(confirmation.getByRole('button', { name: 'Remove' }));
      await expect(confirmation).toBeHidden();
      await expect(dish).toBeHidden();
      await expect(page.getByRole('button', { name: 'Add dish' })).toBeFocused();
      await expect(page.getByRole('status').filter({ hasText: 'was removed' })).toHaveText(
        `${recipe} was removed`,
      );
      await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden();
    },
  );
});

test('focus moves to the message each time removing a dish fails', async ({
  baseURL,
  page,
}, testInfo) => {
  await withRecipeAndMenu(
    { page, baseURL },
    testInfo,
    { name: 'Clingy stew', days: failedRemovalDays },
    async ({ recipe, recipeId, menuId, create, deleteResource }) => {
      await create(`/api/menus/${menuId}/dishes`, { recipeId });
      expect((await deleteResource(`/api/recipes/${recipeId}`)).ok()).toBe(true);
      await page.route('**/api/menus/*/dishes/*', (route) => route.abort());
      await page.goto(`/menus/${menuId}`);
      const dish = page.getByRole('button', { name: `${recipe} 2 portions` });
      await activate(dish);
      await activate(page.getByRole('dialog').getByRole('button', { name: 'Remove from menu' }));
      const confirmation = page.getByRole('alertdialog');
      const failure = confirmation.getByRole('alert');

      const failToRemove = async (): Promise<void> => {
        const failed = page.waitForEvent('requestfailed');
        await activate(confirmation.getByRole('button', { name: 'Remove' }));
        await failed;
        await expect(failure).toHaveText('Not removed. Check your connection and try again.');
        await expect(failure).toBeFocused();
      };

      await failToRemove();
      await failToRemove();
      await expectNoAccessibilityViolations(page);
      await activate(confirmation.getByRole('button', { name: 'Cancel' }));
      await expect(dish).toBeFocused();
    },
  );
});
