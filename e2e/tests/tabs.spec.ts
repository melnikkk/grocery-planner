import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';

const tabs = [
  { label: 'Menus', path: '/menus' },
  { label: 'Recipes', path: '/recipes' },
  { label: 'Products', path: '/products' },
] as const;

test('opens on the Menus tab', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/menus$/);
  await expect(page.getByRole('heading', { name: 'Menus' })).toBeVisible();
});

test('the household opens from its circle and passes the accessibility check', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/recipes');
  const circle = page.getByRole('link', { name: 'Open Alder household' });
  expect((await circle.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await circle.click();
  await expect(page).toHaveURL(/\/household$/);
  await expect(page).toHaveTitle('Household | Grocery Planner');
  await expect(page.getByRole('heading', { name: 'Alder household' })).toBeVisible();
  await expectNoAccessibilityViolations(page);
  await page.getByRole('link', { name: 'Back to menus' }).click();
  await expect(page).toHaveURL(/\/menus$/);
});

for (const tab of tabs) {
  test(`${tab.label} tab opens, survives a reload and passes the accessibility check`, async ({
    page,
  }) => {
    await page.goto('/menus');
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: tab.label })
      .click();
    await expect(page).toHaveURL(new RegExp(`${tab.path}$`));
    await expect(page.getByRole('heading', { name: tab.label })).toBeVisible();
    await expect(page).toHaveTitle(`${tab.label} | Grocery Planner`);
    await page.reload();
    await expect(page).toHaveURL(new RegExp(`${tab.path}$`));
    await expect(page.getByRole('heading', { name: tab.label })).toBeVisible();
    await expectNoAccessibilityViolations(page);
  });
}
