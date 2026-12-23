import { expect, test } from '@playwright/test';

test('fails on purpose to check that CI blocks it', async ({ page }) => {
  await page.goto('/menus');
  await expect(page.getByRole('heading', { name: 'This heading does not exist' })).toBeVisible();
});
