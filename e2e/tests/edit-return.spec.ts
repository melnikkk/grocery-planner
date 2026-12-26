import { expect, test } from '@playwright/test';
import { activate, openMenus } from '../support/pages';
import { withRecipeAndMenu } from '../support/recipe-and-menu';

const days: Record<string, string> = {
  'chromium-pixel': '2051-03-03',
  'webkit-iphone': '2052-04-04',
};

const titles: Record<string, string> = {
  'chromium-pixel': '3 Mar 2051',
  'webkit-iphone': '4 Apr 2052',
};

test('editing from a list returns to the list', async ({ baseURL, page }, testInfo) => {
  await withRecipeAndMenu(
    { page, baseURL },
    testInfo,
    { name: 'Boomerang bake', days },
    async ({ recipe }) => {
      const tab = (name: string) =>
        page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });
      const dialog = page.getByRole('dialog');
      await openMenus(page);
      await activate(tab('Recipes'));

      await activate(page.getByRole('button', { name: `More actions for ${recipe}` }));
      await activate(dialog.getByRole('link', { name: 'Edit' }));
      await expect(page.getByLabel('Name')).toHaveValue(recipe);
      await page.reload();
      await expect(page.getByLabel('Name')).toHaveValue(recipe);
      await activate(page.getByRole('button', { name: 'Save' }));
      await expect(page).toHaveURL(/\/recipes$/);
      await page.goBack();
      await expect(page).toHaveURL(/\/menus$/);

      const dots = page.getByRole('button', {
        name: new RegExp(`^More actions for .*${titles[testInfo.project.name]}`),
      });
      await expect(page.getByRole('heading', { level: 1, name: 'Menus' })).toBeVisible();
      await activate(tab('Recipes'));
      await expect(page.getByRole('heading', { level: 1, name: 'Recipes' })).toBeVisible();
      await activate(tab('Menus'));
      await activate(dots);
      await activate(dialog.getByRole('link', { name: 'Change dates' }));
      await expect(page.getByLabel('Start date')).toHaveValue(days[testInfo.project.name] ?? '');
      await activate(page.getByRole('button', { name: 'Cancel' }));
      await expect(page).toHaveURL(/\/menus$/);
      await expect(dots).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(/\/recipes$/);
    },
  );
});
