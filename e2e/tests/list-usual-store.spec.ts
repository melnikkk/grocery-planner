import { expect, test, type APIResponse } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate, openShoppingList } from '../support/pages';

// Both browsers share a household, so each one plans its own days.
const days: Record<string, [string, string]> = {
  'chromium-pixel': ['2041-03-05', '2041-03-06'],
  'webkit-iphone': ['2042-04-07', '2042-04-08'],
};

const createdId = async (response: APIResponse): Promise<string> => {
  expect(response.status()).toBe(201);
  const { id }: { id: string } = await response.json();
  return id;
};

test('a member makes a move the usual store of the product', async ({
  baseURL,
  page,
}, testInfo) => {
  const suffix = testInfo.project.name;
  const planned = days[suffix];
  if (planned === undefined) {
    throw new Error(`No days for the project ${suffix}`);
  }
  const headers = { Origin: baseURL ?? '' };
  const create = async (path: string, data: object): Promise<string> =>
    createdId(await page.request.post(`/api${path}`, { data, headers }));
  const store = `Permanently far away discounter ${suffix}`;
  await create('/stores', { name: store });
  const product = `Extraordinarily ripe Hass avocados from Andalusia ${suffix}`;
  const productId = await create('/products', {
    name: product,
    unit: 'pcs',
    storeId: null,
    buyFresh: false,
    buyOften: false,
    pack: null,
    brandNote: null,
  });
  const recipeId = await create('/recipes', {
    name: `Guacamole ${suffix}`,
    portions: 1,
    sourceUrl: null,
    note: null,
    ingredients: [{ productId, quantity: { amount: 2, unit: 'pcs' } }],
  });
  const menuIds = await Promise.all(
    planned.map(async (day) => {
      const id = await create('/menus', { startDate: day, endDate: day });
      await create(`/menus/${id}/dishes`, { recipeId });
      return id;
    }),
  );
  const [first = '', second = ''] = menuIds;

  await page.setViewportSize({ width: 360, height: 740 });
  await openShoppingList(page, first);
  await activate(page.getByRole('button', { name: `More actions for ${product}` }));
  const dialog = page.getByRole('dialog');
  await activate(dialog.getByRole('button', { name: 'Move to another store' }));
  await activate(dialog.getByRole('button', { name: store }));
  const offer = page.getByRole('group', { name: `Buy ${product} at ${store} every time?` });
  await expect(offer).toBeVisible();
  await expectNoAccessibilityViolations(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  await activate(offer.getByRole('button', { name: `Always ${store}` }));
  await expect(offer).toBeHidden();
  const group = page.getByRole('region', { name: store });
  await expect(group).toContainText(product);
  await expect(group).not.toContainText('Moved from');

  await openShoppingList(page, second);
  await expect(page.getByRole('region', { name: store })).toContainText(product);

  await Promise.all(
    menuIds.map((id) => page.request.delete(`/api/menus/${id}`, { data: {}, headers })),
  );
});
