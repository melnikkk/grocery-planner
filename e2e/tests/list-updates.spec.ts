import { expect, test, type APIResponse } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { ben, storageStatePath } from '../support/members';
import { activate, openShoppingList } from '../support/pages';

const viewport = { width: 360, height: 740 };

// Both browsers share a household, so each one plans its own day.
const days: Record<string, string> = {
  'chromium-pixel': '2039-07-07',
  'webkit-iphone': '2040-08-08',
};

const createdId = async (response: APIResponse): Promise<string> => {
  expect(response.status()).toBe(201);
  const { id }: { id: string } = await response.json();
  return id;
};

test('the list follows the portions, and unticking combines its lines', async ({
  baseURL,
  browser,
  page,
}) => {
  const { name: suffix } = test.info().project;
  const day = days[suffix];
  if (day === undefined) {
    throw new Error(`No day for the project ${suffix}`);
  }
  const headers = { Origin: baseURL ?? '' };
  const create = async (path: string, data: object): Promise<string> =>
    createdId(await page.request.post(`/api${path}`, { data, headers }));

  const flour = `Followed flour ${suffix}`;
  const recipe = `Followed bread ${suffix}`;
  const productId = await create('/products', {
    name: flour,
    unit: 'g',
    storeId: null,
    buyFresh: false,
    buyOften: false,
    pack: null,
    brandNote: null,
  });
  const recipeId = await create('/recipes', {
    name: recipe,
    portions: 5,
    sourceUrl: null,
    note: null,
    ingredients: [{ productId, quantity: { amount: 500, unit: 'g' } }],
  });
  const menuId = await create('/menus', { startDate: day, endDate: day });
  await create(`/menus/${menuId}/dishes`, { recipeId });
  await page.setViewportSize(viewport);
  await openShoppingList(page, menuId);
  const context = await browser.newContext({ storageState: storageStatePath(ben), viewport });
  try {
    const other = await context.newPage();
    const bought = page.getByRole('checkbox', { name: new RegExp(`${flour}.*500 g`) });
    const missing = page.getByRole('checkbox', { name: new RegExp(`${flour}.*300 g`) });

    await bought.check();
    await other.goto(`/menus/${menuId}`);
    await activate(other.getByRole('button', { name: `${recipe} 5 portions` }));
    const sheet = other.getByRole('dialog');
    await activate(sheet.getByRole('button', { name: 'More portions' }));
    await expect(sheet.getByRole('status')).toHaveText('6');
    await activate(sheet.getByRole('button', { name: 'More portions' }));
    await expect(sheet.getByRole('status')).toHaveText('7');
    await activate(sheet.getByRole('button', { name: 'More portions' }));
    await expect(sheet.getByRole('status')).toHaveText('8');

    await expect(missing).toBeVisible({ timeout: 5_000 });
    await expect(missing).not.toBeChecked();
    await expect(bought).toBeChecked();
    await expectNoAccessibilityViolations(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );

    await bought.uncheck();

    const combined = page.getByRole('checkbox', { name: new RegExp(`${flour}.*800 g`) });
    await expect(combined).not.toBeChecked();
    await expect(page.getByRole('checkbox', { name: new RegExp(flour) })).toHaveCount(1);
    await expectNoAccessibilityViolations(page);
  } finally {
    await context.close();
    await page.request.delete(`/api/menus/${menuId}`, { data: {}, headers });
  }
});
