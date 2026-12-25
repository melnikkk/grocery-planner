import { expect, test } from '@playwright/test';
import { cleo } from '../support/members';
import { signInThroughApi } from '../support/sign-in';

// The other tests expect the Alder household to have no current menu.
test.use({ storageState: { cookies: [], origins: [] } });

const dayFromNow = (days: number): string =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

test('opens on the current menu', async ({ page, context, baseURL }) => {
  await signInThroughApi(context, baseURL, cleo);
  const created = await context.request.post('/api/menus', {
    data: { startDate: dayFromNow(-2), endDate: dayFromNow(2) },
    headers: { Origin: baseURL ?? '' },
  });
  expect(created.status()).toBe(201);

  await page.goto('/');

  // Both browsers add such a menu to the same household, so either one can open.
  await expect(page).toHaveURL(/\/menus\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('link', { name: 'Shopping list' })).toBeVisible();
  await page.getByRole('link', { name: 'Menus', exact: true }).click();
  await expect(page).toHaveURL(/\/menus$/);
});
