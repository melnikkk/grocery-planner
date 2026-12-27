import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate, openProducts, openRecipes, typeText } from '../support/pages';
import { withRecipeAndMenu } from '../support/recipe-and-menu';

// Both browsers share a household, so each one plans its own days.
const days: Record<string, string> = {
  'chromium-pixel': '2053-05-05',
  'webkit-iphone': '2054-06-06',
};

const weeks: Record<string, { start: string; end: string; day: string }> = {
  'chromium-pixel': { start: '2053-07-07', end: '2053-07-13', day: 'Wed 9 Jul 2053' },
  'webkit-iphone': { start: '2054-08-03', end: '2054-08-09', day: 'Wed 5 Aug 2054' },
};

test('a member saves a recipe, creating a missing product on the way', async ({
  baseURL,
  page,
}, testInfo) => {
  const suffix = testInfo.project.name;
  const recipe = `Margherita ${suffix}`;
  const product = `Tipo 00 ${suffix}`;
  const source = `${baseURL}/menus`;
  await page.setViewportSize({ width: 360, height: 740 });
  await openRecipes(page);
  await activate(page.getByRole('link', { name: 'Add recipe' }));
  await page.getByLabel('Name').fill(recipe);
  await page.getByLabel('Portions').fill('4');

  const dialog = page.getByRole('dialog');
  await activate(page.getByRole('button', { name: 'Add ingredient' }));
  await typeText(dialog.getByLabel('Search products'), 'buckwheat');
  await activate(dialog.getByRole('button', { name: 'Buckwheat', exact: true }));
  await expect(page.getByRole('group', { name: 'Buckwheat' }).getByLabel('Amount')).toBeFocused();

  await activate(page.getByRole('button', { name: 'Add ingredient' }));
  await expectNoAccessibilityViolations(page);
  await typeText(dialog.getByLabel('Search products'), product);
  await activate(dialog.getByRole('button', { name: 'Create a new product' }));
  await expect(dialog.getByLabel('Name')).toHaveValue(product);
  await expectNoAccessibilityViolations(page);
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(dialog).toBeHidden();
  const amount = page.getByRole('group', { name: product }).getByLabel('Amount');
  await expect(amount).toBeFocused();
  await amount.fill('1,5');
  await page.getByRole('group', { name: product }).getByLabel('Unit').selectOption('kg');
  await page.getByLabel('Source link (optional)').fill(source);
  await page.getByLabel('Note (optional)').fill('Rest the dough overnight.');
  await expectNoAccessibilityViolations(page);
  await activate(page.getByRole('button', { name: 'Save' }));

  await expect(page.getByRole('heading', { name: recipe })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Buckwheat' })).toContainText(
    'to taste',
  );
  await expect(page.getByRole('listitem').filter({ hasText: product })).toContainText('1.5 kg');
  await expect(page.getByText('Rest the dough overnight.')).toBeVisible();
  await expectNoAccessibilityViolations(page);
  const popup = page.waitForEvent('popup');
  await activate(page.getByRole('link', { name: source }));
  await expect(await popup).toHaveURL(source);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  await activate(page.getByRole('link', { name: 'Back to recipes' }));
  await expect(page.getByRole('link', { name: recipe })).toBeVisible();

  await openProducts(page);
  await typeText(page.getByLabel('Search products'), product);
  await activate(page.getByRole('button', { name: new RegExp(`^${product}`) }));
  await activate(page.getByRole('dialog').getByRole('button', { name: 'Delete product' }));
  const warning = page.getByRole('alertdialog');
  await warning.getByRole('button', { name: 'Delete' }).click();
  await expect(warning.getByRole('alert')).toContainText(recipe);
});

test('a member finds, edits and deletes a recipe', async ({ page }, testInfo) => {
  const suffix = testInfo.project.name;
  const recipe = `Focaccia ${suffix}`;
  const renamed = `Schiacciata ${suffix}`;
  await page.setViewportSize({ width: 360, height: 740 });
  await openRecipes(page);
  await activate(page.getByRole('link', { name: 'Add recipe' }));
  await page.getByLabel('Name').fill(recipe);
  await page.getByLabel('Portions').fill('2');
  const dialog = page.getByRole('dialog');
  await activate(page.getByRole('button', { name: 'Add ingredient' }));
  await typeText(dialog.getByLabel('Search products'), 'buckwheat');
  await activate(dialog.getByRole('button', { name: 'Buckwheat', exact: true }));
  await activate(page.getByRole('button', { name: 'Save' }));
  await expect(page.getByRole('heading', { name: recipe })).toBeVisible();

  await activate(page.getByRole('link', { name: 'Back to recipes' }));
  await typeText(page.getByLabel('Search recipes'), recipe.slice(2).toUpperCase());
  await expect(page.getByRole('main').getByRole('listitem')).toHaveText([
    `${recipe}, 2 portions · 1 ingredient`,
  ]);
  await expectNoAccessibilityViolations(page);
  await activate(page.getByRole('link', { name: recipe }));
  // The list has a button of the same name, so wait for the recipe’s page.
  await expect(page.getByRole('heading', { level: 1, name: recipe })).toBeVisible();

  await activate(page.getByRole('button', { name: `More actions for ${recipe}` }));
  await activate(dialog.getByRole('link', { name: 'Edit' }));
  await expect(page.getByLabel('Name')).toHaveValue(recipe);
  await expectNoAccessibilityViolations(page);
  await page.getByLabel('Name').fill(renamed);
  await page.getByLabel('Portions').fill('6');
  await page.getByRole('group', { name: 'Buckwheat' }).getByLabel('Amount').fill('200');
  await activate(page.getByRole('button', { name: 'Save' }));

  await expect(page.getByRole('heading', { name: renamed })).toBeVisible();
  await expect(page.getByText('Portions: 6')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Buckwheat' })).toContainText('200 g');

  await activate(page.getByRole('link', { name: 'Back to recipes' }));
  await expect(page.getByRole('heading', { level: 1, name: 'Recipes' })).toBeVisible();
  await activate(page.getByRole('button', { name: `More actions for ${renamed}` }));
  await activate(dialog.getByRole('button', { name: 'Delete' }));
  const warning = page.getByRole('alertdialog');
  await expectNoAccessibilityViolations(page);
  await activate(warning.getByRole('button', { name: 'Delete' }));

  await expect(page.getByRole('link', { name: renamed })).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Recipes' })).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: 'was deleted' })).toHaveText(
    `${renamed} was deleted`,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('a member adds a recipe to a day of a menu from its page', async ({
  baseURL,
  page,
}, testInfo) => {
  const week = weeks[testInfo.project.name];
  if (week === undefined) {
    throw new Error(`No week for the project ${testInfo.project.name}`);
  }
  await page.setViewportSize({ width: 375, height: 667 });
  await withRecipeAndMenu(
    { page, baseURL },
    testInfo,
    { name: 'Page plan pie', days },
    async ({ recipe, recipeId, create, deleteResource }) => {
      const menuId = await create('/api/menus', { startDate: week.start, endDate: week.end });
      try {
        await page.goto(`/recipes/${recipeId}`);
        const dialog = page.getByRole('dialog');
        const add = page.getByRole('button', { name: 'Add to a menu' });
        await activate(add);
        await dialog.getByLabel('Menu').selectOption(menuId);
        await dialog.getByRole('radio', { name: week.day }).press('Space');
        await expectNoAccessibilityViolations(page);
        await activate(dialog.getByRole('button', { name: 'Cancel' }));
        await expect(add).toBeFocused();

        await activate(add);
        await dialog.getByLabel('Menu').selectOption(menuId);
        await dialog.getByRole('radio', { name: week.day }).press('Space');
        const save = dialog.getByRole('button', { name: 'Add to menu' });
        await save.focus();
        await expect(save).toBeInViewport({ ratio: 1 });
        await activate(save);
        await activate(dialog.getByRole('link', { name: 'Open menu' }));

        await expect(page.getByRole('heading', { level: 2, name: week.day })).toBeVisible();
        await expect(
          page.getByRole('button', { name: new RegExp(`^${recipe} 2 portions$`) }),
        ).toBeVisible();
      } finally {
        await deleteResource(`/api/menus/${menuId}`);
      }
    },
  );
});
