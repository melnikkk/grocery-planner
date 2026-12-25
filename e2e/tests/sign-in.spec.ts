import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { cleo } from '../support/members';
import { signInThroughApi } from '../support/sign-in';

test.use({ storageState: { cookies: [], origins: [] } });

test('shows the sign-in screen and passes the accessibility check', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Grocery Planner' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue as demo user' })).toBeVisible();
  await expectNoAccessibilityViolations(page);
});

test('signs in with the demo button and sees their household', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue as demo user' }).click();
  await expect(page).toHaveURL(/\/menus$/);
  await page.getByRole('link', { name: 'Open Alder household' }).click();
  await expect(page.getByRole('heading', { name: 'Alder household' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Ben Alder' })).toBeVisible();
});

test('signs out and stays signed out after a reload', async ({ page, context, baseURL }) => {
  await signInThroughApi(context, baseURL, cleo);
  await page.goto('/household');
  await expect(page.getByText('Signed in as')).toContainText('Cleo Birch');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});
