import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate, typeText } from '../support/pages';
import { withRecipeAndMenu } from '../support/recipe-and-menu';

const days: Record<string, string> = {
  'chromium-pixel': '2047-04-04',
  'webkit-iphone': '2048-05-05',
};

test('focus moves to the message each time adding a dish fails', async ({
  baseURL,
  page,
}, testInfo) => {
  await withRecipeAndMenu(
    { page, baseURL },
    testInfo,
    { name: 'Stubborn pie', days },
    async ({ recipe, menuId }) => {
      await page.route('**/api/menus/*/dishes', (route) => route.abort());
      await page.setViewportSize({ width: 360, height: 420 });
      await page.goto(`/menus/${menuId}`);
      await activate(page.getByRole('button', { name: 'Add dish' }));
      const dialog = page.getByRole('dialog');
      await typeText(dialog.getByLabel('Search recipes'), recipe);
      const choice = dialog.getByRole('button', { name: recipe });
      const failure = dialog.getByRole('alert');

      const failToAdd = async (): Promise<void> => {
        const failed = page.waitForEvent('requestfailed');
        await activate(choice);
        await failed;
        await expect(failure).toHaveText('Not saved. Check your connection and try again.');
        await expect(failure).toBeFocused();
        await expect(failure).toBeInViewport({ ratio: 1 });
      };

      await failToAdd();
      await failToAdd();
      await expectNoAccessibilityViolations(page);
    },
  );
});
