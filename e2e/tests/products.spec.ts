import { expect, test, type Locator } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { ben, storageStatePath } from '../support/members';
import { activate, openProducts, openStores, typeText } from '../support/pages';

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
    await Promise.all([openStores(page), openProducts(benPage)]);
    await activate(page.getByRole('button', { name: 'Add a store' }));
    await page.getByRole('dialog').getByLabel('Name').fill(store);
    await activate(page.getByRole('dialog').getByRole('button', { name: 'Save' }));
    await expect(page.getByRole('listitem').filter({ hasText: store })).toBeVisible();

    await page.getByRole('link', { name: 'Back to products' }).click();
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

    await typeText(page.getByLabel('Search products'), product.toUpperCase());
    const row = page.getByRole('listitem').filter({ hasText: product });
    const benRow = benPage.getByRole('listitem').filter({ hasText: product });
    await expect(row).toContainText(`g · ${store} · Pack 1.5 kg`);
    await expect(benRow).toContainText(store);
    await expectNoAccessibilityViolations(page);

    const chips = page.getByRole('navigation', { name: 'Store' });
    await activate(chips.getByRole('link', { name: store }));
    await expect(chips.getByRole('link', { name: store })).toHaveAttribute('aria-current', 'true');
    await expect(row).toBeVisible();
    await expect(page.getByLabel('Search products')).toHaveValue(product.toUpperCase());
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()?.width ?? 0,
    );

    await activate(page.getByRole('link', { name: 'Edit stores' }));
    await expect(page).toHaveTitle('Stores | Grocery Planner');
    await expectNoAccessibilityViolations(page);
    await activate(page.getByRole('button', { name: store, exact: true }));
    await activate(page.getByRole('dialog').getByRole('button', { name: 'Delete store' }));
    const warning = page.getByRole('alertdialog');
    await expect(warning).toContainText('1 product uses this store');
    await warning.getByRole('button', { name: 'Delete' }).click();
    await expect(warning).toBeHidden();
    await expect(benRow).toContainText('g · No store · Pack 1.5 kg');

    const benProduct = benPage.getByRole('button', { name: new RegExp(`^${product}`) });
    const deleteProduct = benPage.getByRole('button', { name: 'Delete product' });
    const confirmation = benPage.getByRole('alertdialog');
    await activate(benProduct);
    await expect(benPage.getByRole('dialog').getByLabel('Name')).toBeFocused();
    await expectNoAccessibilityViolations(benPage);
    await activate(deleteProduct);
    await activate(confirmation.getByRole('button', { name: 'Cancel' }));
    await expect(benProduct).toBeFocused();
    await activate(benProduct);
    await activate(deleteProduct);
    await activate(confirmation.getByRole('button', { name: 'Delete' }));
    await expect(benRow).toBeHidden();
    await expect(benPage.getByRole('heading', { name: 'Products' })).toBeFocused();
  } finally {
    await benContext.close();
  }
});

const topOf = async (control: Locator) => (await control.boundingBox())?.y ?? -1;

const bottomOf = async (control: Locator) => {
  const box = await control.boundingBox();
  return box === null ? Infinity : box.y + box.height;
};

const scrollUnderTheBars = (control: Locator) =>
  control.evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top));

test('the search and the selection stay in view while the products scroll', async ({ page }) => {
  await openProducts(page);
  const search = page.getByRole('searchbox', { name: 'Search products' });
  const rows = page.getByRole('main').getByRole('listitem').getByRole('button');
  const scrollToEnd = () => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

  await expect(rows.nth(10)).toBeVisible();
  await scrollToEnd();
  await expect(search).toBeInViewport({ ratio: 1 });
  expect(await topOf(search)).toBeLessThan(16);
  await expectNoAccessibilityViolations(page);

  await scrollUnderTheBars(rows.nth(10));
  await rows.nth(10).focus();
  expect(await topOf(rows.nth(10))).toBeGreaterThanOrEqual(await bottomOf(search));

  await scrollToEnd();
  await typeText(search, 'buckwheat');
  const found = page.getByRole('button', { name: /^Buckwheat/ });
  await expect(found).toBeInViewport({ ratio: 1 });
  expect(await topOf(found)).toBeGreaterThanOrEqual(await bottomOf(search));
  await typeText(search, '');

  await page.getByRole('button', { name: 'Select several' }).click();
  await scrollToEnd();
  const selectAll = page.getByRole('button', { name: 'Select all' });
  await expect(search).toBeInViewport({ ratio: 1 });
  await expect(selectAll).toBeInViewport({ ratio: 1 });
  expect(await topOf(selectAll)).toBeGreaterThanOrEqual(await bottomOf(search));
  await expectNoAccessibilityViolations(page);

  const checkbox = page.getByRole('checkbox').nth(10);
  await scrollUnderTheBars(checkbox);
  await checkbox.focus();
  expect(await topOf(checkbox)).toBeGreaterThanOrEqual(await bottomOf(selectAll));
});

test('a new household has starter products, and several can be changed at once', async ({
  page,
}, testInfo) => {
  const names = [`Bulk oats ${testInfo.project.name}`, `Bulk rice ${testInfo.project.name}`];
  await openProducts(page);
  await expect(page.getByRole('listitem').filter({ hasText: 'Buckwheat' })).toBeVisible();
  await expectNoAccessibilityViolations(page);
  const addProduct = async (name = ''): Promise<void> => {
    await page.getByRole('button', { name: 'Add product' }).click();
    await page.getByRole('dialog').getByLabel('Name').fill(name);
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  };
  await addProduct(names[0]);
  await addProduct(names[1]);

  await page.getByRole('button', { name: 'Select several' }).click();
  await typeText(page.getByLabel('Search products'), `rice ${testInfo.project.name}`);
  await page.getByRole('checkbox').check();
  await typeText(page.getByLabel('Search products'), 'bulk');
  await page.getByRole('checkbox', { name: names[0] }).check();
  await expect(page.getByText('2 selected')).toBeVisible();
  await expectNoAccessibilityViolations(page);
  await page.getByRole('button', { name: 'Change' }).click();
  const dialog = page.getByRole('dialog');
  await expectNoAccessibilityViolations(page);
  await dialog.getByLabel('Buy fresh').selectOption('on');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByRole('listitem').filter({ hasText: names[0] })).toContainText('Buy fresh');
  await expect(page.getByRole('listitem').filter({ hasText: names[1] })).toContainText('Buy fresh');
});
