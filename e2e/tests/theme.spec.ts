import { expect, test, type Page } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { ben, storageStatePath } from '../support/members';
import { activate, openHousehold } from '../support/pages';

const fridge = (page: Page) => page.getByRole('switch', { name: 'Dark theme' });
const matchPhone = (page: Page) => page.getByRole('switch', { name: 'Match my phone' });

const expectTheme = async (page: Page, theme: 'light' | 'dark'): Promise<void> => {
  await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    'content',
    theme === 'dark' ? '#101713' : '#FAFCFA',
  );
};

const expectFridge = async (page: Page, theme: 'light' | 'dark'): Promise<void> => {
  await expectTheme(page, theme);
  await expect(fridge(page)).toBeChecked({ checked: theme === 'dark' });
  await expect(page.getByText(theme === 'dark' ? 'Dark' : 'Light', { exact: true })).toBeVisible();
};

test('the fridge changes the theme on this device only, and it is kept', async ({
  browser,
  page,
  context,
}) => {
  const benContext = await browser.newContext({ storageState: storageStatePath(ben) });
  try {
    const benPage = await benContext.newPage();
    await Promise.all([openHousehold(page), openHousehold(benPage)]);
    await expectFridge(page, 'light');
    await expect(matchPhone(page)).toBeChecked();
    await expectNoAccessibilityViolations(page);
    const box = await fridge(page).boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);

    await fridge(page).press('Space');
    await expectFridge(page, 'dark');
    await expect(matchPhone(page)).not.toBeChecked();
    await fridge(page).press('Enter');
    await expectFridge(page, 'light');
    await fridge(page).click();
    await expectFridge(page, 'dark');
    await expectNoAccessibilityViolations(page);

    await page.reload();
    await expectFridge(page, 'dark');
    await benPage.reload();
    await expectFridge(benPage, 'light');

    await context.clearCookies();
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    await expectTheme(page, 'dark');
  } finally {
    await benContext.close();
  }
});

test('a page that is open in another tab changes too', async ({ page, context }) => {
  const otherPage = await context.newPage();
  await Promise.all([openHousehold(page), openHousehold(otherPage)]);

  await fridge(page).click();
  await expectFridge(otherPage, 'dark');
  await expect(matchPhone(otherPage)).not.toBeChecked();

  await matchPhone(otherPage).click();
  await expectFridge(page, 'light');
  await expect(matchPhone(page)).toBeChecked();
});

test('the app follows the phone until the fridge is used', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openHousehold(page);
  await expectFridge(page, 'dark');

  await page.emulateMedia({ colorScheme: 'light' });
  await expectFridge(page, 'light');

  await activate(fridge(page));
  await expectFridge(page, 'dark');
  await activate(matchPhone(page));
  await expectFridge(page, 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expectFridge(page, 'dark');
});

test('the theme is set before the app has loaded', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.route('**/assets/*.js', (route) => route.abort());

  await page.goto('/');

  await expect(page.locator('#root')).toBeEmpty();
  await expectTheme(page, 'dark');
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
});

for (const path of [
  '/menus',
  '/menus/new',
  '/recipes',
  '/recipes/new',
  '/products',
  '/products/stores',
  '/household/restrictions',
]) {
  test(`${path} passes the accessibility check in the dark theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/^Loading/)).toHaveCount(0);
    await expect(page.locator('body')).toHaveCSS('background-color', /^oklch\(0\.196 /);
    await expectNoAccessibilityViolations(page);
  });
}
