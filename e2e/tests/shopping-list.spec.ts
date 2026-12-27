import { expect, test, type APIResponse } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { ben, storageStatePath } from '../support/members';
import { activate, openShoppingList, typeText } from '../support/pages';

// Both browsers share a household, so each one plans its own days.
const days: Record<string, string> = {
  'chromium-pixel': '2033-05-02',
  'webkit-iphone': '2034-06-05',
};

const createdId = async (response: APIResponse): Promise<string> => {
  expect(response.status()).toBe(201);
  const { id }: { id: string } = await response.json();
  return id;
};

test('a member sees the list fill while another adds a dish', async ({
  browser,
  baseURL,
  page,
}, testInfo) => {
  const suffix = testInfo.project.name;
  const day = days[suffix];
  if (day === undefined) {
    throw new Error(`No day for the project ${suffix}`);
  }
  const create = async (path: string, data: object): Promise<string> =>
    createdId(await page.request.post(`/api${path}`, { data, headers: { Origin: baseURL ?? '' } }));
  const storeId = await create('/stores', { name: `Depot ${suffix}` });
  const productId = await create('/products', {
    name: `List flour ${suffix}`,
    unit: 'g',
    storeId,
    buyFresh: false,
    buyOften: false,
    pack: { amount: 1, unit: 'kg' },
    brandNote: 'Blue pack',
  });
  const recipe = `List bread ${suffix}`;
  await create('/recipes', {
    name: recipe,
    portions: 4,
    sourceUrl: null,
    note: null,
    ingredients: [{ productId, quantity: { amount: 500, unit: 'g' } }],
  });
  const menuId = await create('/menus', { startDate: day, endDate: day });
  const expectNoHorizontalScroll = async (): Promise<void> => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  };
  await page.setViewportSize({ width: 360, height: 740 });

  await openShoppingList(page, menuId);
  await expect(page.getByText(/fills from the menu’s dishes/)).toBeVisible();
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();

  const context = await browser.newContext({ storageState: storageStatePath(ben) });
  const other = await context.newPage();
  await other.goto(`/menus/${menuId}`);
  await activate(other.getByRole('button', { name: 'Add dish' }));
  const dialog = other.getByRole('dialog');
  await typeText(dialog.getByLabel('Search recipes'), recipe);
  await activate(dialog.getByRole('button', { name: recipe }));
  await expect(dialog).toBeHidden();

  const group = page.getByRole('region', { name: `Depot ${suffix}` });
  const line = group.getByRole('listitem');
  await expect(line).toContainText(`List flour ${suffix}`, { timeout: 5_000 });
  await expect(line).toContainText('500 g (1 × 1 kg)');
  await expect(line).toContainText('Blue pack');
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();

  await page.goto(`/menus/${menuId}`);
  await activate(page.getByRole('button', { name: `${recipe} 4 portions` }));
  const sheet = page.getByRole('dialog');
  await activate(sheet.getByRole('button', { name: 'More portions' }));
  await expect(sheet.getByRole('status')).toHaveText('5');
  await activate(sheet.getByRole('button', { name: 'More portions' }));
  await expect(sheet.getByRole('status')).toHaveText('6');
  await activate(sheet.getByRole('button', { name: 'Done' }));
  const listLink = page.getByRole('link', { name: 'Shopping list: 1 to buy' });
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();
  await activate(listLink);
  await expect(page).toHaveURL(new RegExp(`/shopping/${menuId}$`));
  await expect(line).toContainText('750 g (1 × 1 kg)');

  await context.close();
  await page.request.delete(`/api/menus/${menuId}`, {
    data: {},
    headers: { Origin: baseURL ?? '' },
  });
});
