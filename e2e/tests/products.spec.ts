import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { ben, storageStatePath } from '../support/members';
import { openHousehold, openProducts } from '../support/pages';

test('a member describes a product, and deleting its store warns first', async ({
  browser,
  page,
}, testInfo) => {
  const suffix = testInfo.project.name;
  const store = `Mill ${suffix}`;
  const product = `Rye flour ${suffix}`;
  const benContext = await browser.newContext({ storageState: storageStatePath(ben) });
  try {
    const benPage = await benContext.newPage();
    await Promise.all([openHousehold(page), openProducts(benPage)]);
    await page.getByLabel('Add a store').fill(store);
    await page.getByRole('button', { name: 'Add store' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: store })).toBeVisible();

    await page.getByRole('link', { name: 'Manage products' }).click();
    await page.getByRole('button', { name: 'Add product' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name').fill(product);
    await dialog.getByLabel('Usual store (optional)').selectOption({ label: store });
    await dialog.getByLabel('Pack size (optional)').fill('1,5');
    await dialog.getByLabel('Pack unit').selectOption('ml');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog.getByRole('alert')).toContainText('fits the usual unit');
    await expectNoAccessibilityViolations(page);
    await dialog.getByLabel('Pack unit').selectOption('kg');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();

    await page.getByLabel('Search products').fill(product.toUpperCase());
    const row = page.getByRole('listitem').filter({ hasText: product });
    const benRow = benPage.getByRole('listitem').filter({ hasText: product });
    await expect(row).toContainText(`g · ${store} · Pack 1.5 kg`);
    await expect(benRow).toContainText(store);
    await expectNoAccessibilityViolations(page);

    await page.getByRole('link', { name: 'Back to household' }).click();
    await page.getByRole('button', { name: `Delete ${store}` }).click();
    const warning = page.getByRole('alertdialog');
    await expect(warning).toContainText('1 product uses this store');
    await warning.getByRole('button', { name: 'Delete' }).click();
    await expect(warning).toBeHidden();
    await expect(benRow).toContainText('g · Pack 1.5 kg');

    await benPage.getByRole('button', { name: `Delete ${product}` }).click();
    await benPage.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(benRow).toBeHidden();
  } finally {
    await benContext.close();
  }
});
