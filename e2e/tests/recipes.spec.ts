import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate, openProducts, openRecipes } from '../support/pages';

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
  await dialog.getByLabel('Search products').fill('buckwheat');
  await activate(dialog.getByRole('button', { name: 'Buckwheat', exact: true }));
  await expect(page.getByRole('group', { name: 'Buckwheat' }).getByLabel('Amount')).toBeFocused();

  await activate(page.getByRole('button', { name: 'Add ingredient' }));
  await expectNoAccessibilityViolations(page);
  await dialog.getByLabel('Search products').fill(product);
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
  await page.getByLabel('Search products').fill(product);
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
  await dialog.getByLabel('Search products').fill('buckwheat');
  await activate(dialog.getByRole('button', { name: 'Buckwheat', exact: true }));
  await activate(page.getByRole('button', { name: 'Save' }));
  await expect(page.getByRole('heading', { name: recipe })).toBeVisible();

  await activate(page.getByRole('link', { name: 'Back to recipes' }));
  await page.getByLabel('Search recipes').fill(recipe.slice(2).toUpperCase());
  await expect(page.getByRole('main').getByRole('listitem')).toHaveText([recipe]);
  await expectNoAccessibilityViolations(page);
  await activate(page.getByRole('link', { name: recipe }));

  await activate(page.getByRole('link', { name: 'Edit' }));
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
