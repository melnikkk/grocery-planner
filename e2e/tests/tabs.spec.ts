import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';

const tabs = [
  { label: 'Menus', path: '/menus' },
  { label: 'Recipes', path: '/recipes' },
  { label: 'Household', path: '/household' },
] as const;

test('opens on the Household tab', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/household$/);
  await expect(page.getByRole('heading', { name: 'Household' })).toBeVisible();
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
