import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate, openProducts, openShoppingList, typeText } from '../support/pages';

// Both browsers share a household, so each one plans its own day.
const days: Record<string, string> = {
  'chromium-pixel': '2057-01-01',
  'webkit-iphone': '2058-01-01',
};

test('what is bought often is marked once and added to a list together', async ({
  baseURL,
  page,
}, testInfo) => {
  const suffix = testInfo.project.name;
  const day = days[suffix];
  if (day === undefined) {
    throw new Error(`No day for the project ${suffix}`);
  }
  const headers = { Origin: baseURL ?? '' };
  const create = async (path: string, data: object): Promise<string> => {
    const response = await page.request.post(`/api${path}`, { data, headers });
    expect(response.status()).toBe(201);
    const { id }: { id: string } = await response.json();
    return id;
  };
  const remove = async (path: string): Promise<void> => {
    const response = await page.request.delete(`/api${path}`, { data: {}, headers });
    expect(response.ok()).toBe(true);
  };
  const beans = `Whole coffee beans for the slow Sunday breakfast ${suffix}`;
  const wipes = `Kitchen wipes ${suffix}`;
  const beansId = await create('/products', {
    name: beans,
    unit: 'g',
    storeId: null,
    buyFresh: false,
    buyOften: false,
    pack: null,
    brandNote: null,
  });
  const menuId = await create('/menus', { startDate: day, endDate: day });
  await create(`/menus/${menuId}/list/items`, {
    name: wipes,
    quantity: null,
    group: { kind: 'any' },
  });

  try {
    await page.setViewportSize({ width: 360, height: 740 });
    await openProducts(page);
    await typeText(page.getByRole('searchbox', { name: 'Search products' }), beans);
    await activate(page.getByRole('button', { name: new RegExp(`^${beans}`) }));
    const form = page.getByRole('dialog', { name: beans });
    await form.getByLabel(/^Buy often/).check();
    await activate(form.getByRole('button', { name: 'Save' }));
    await expect(form).toBeHidden();
    await expect(page.getByRole('button', { name: new RegExp(`^${beans}`) })).toContainText(
      'Buy often',
    );

    await openShoppingList(page, menuId);
    await activate(page.getByRole('button', { name: `More actions for ${wipes}` }));
    await activate(page.getByRole('button', { name: 'Save as “buy often”' }));
    await expect(page.getByRole('dialog')).toBeHidden();

    const trigger = page.getByRole('button', { name: 'Buy often', exact: true });
    await activate(trigger);
    const picker = page.getByRole('dialog', { name: 'Buy often' });
    const listed = picker.getByRole('checkbox', { name: new RegExp(`^${wipes}.*On the list`) });
    await expect(listed).toBeChecked();
    await expect(listed).toBeDisabled();
    await picker.getByRole('checkbox', { name: new RegExp(`^${beans}`) }).check();
    await expectNoAccessibilityViolations(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );

    await activate(picker.getByRole('button', { name: 'Add 1 product' }));
    await expect(picker).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.getByRole('region', { name: 'Any store' })).toContainText(beans);
    await expect(page.getByRole('checkbox', { name: new RegExp(beans) })).toHaveCount(1);
  } finally {
    await remove(`/menus/${menuId}`);
    const products: Array<{ id: string; name: string }> = await (
      await page.request.get('/api/products')
    ).json();
    await Promise.all(
      products
        .filter(({ id, name }) => id === beansId || name === wipes)
        .map(({ id }) => remove(`/products/${id}`)),
    );
  }
});
