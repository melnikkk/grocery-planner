import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate } from '../support/pages';

// Both browsers share a household, so each one plans its own day.
const days: Record<string, string> = {
  'chromium-pixel': '2045-02-02',
  'webkit-iphone': '2046-03-03',
};

test('a dish whose recipe was deleted is removed only after a confirmation', async ({
  baseURL,
  page,
}, testInfo) => {
  const day = days[testInfo.project.name];
  if (day === undefined) {
    throw new Error(`No day for the project ${testInfo.project.name}`);
  }
  const recipe = `Forgotten stew ${testInfo.project.name}`;
  const headers = { Origin: baseURL ?? '' };
  const create = async (path: string, data: object): Promise<string> => {
    const response = await page.request.post(path, { data, headers });
    expect(response.status()).toBe(201);
    const { id }: { id: string } = await response.json();
    return id;
  };
  const products: Array<{ id: string }> = await (await page.request.get('/api/products')).json();
  const recipeId = await create('/api/recipes', {
    name: recipe,
    portions: 2,
    sourceUrl: '',
    note: '',
    ingredients: [{ productId: products[0]?.id, quantity: null }],
  });
  const menuId = await create('/api/menus', { startDate: day, endDate: day });
  try {
    await create(`/api/menus/${menuId}/dishes`, { recipeId });
    const deleted = await page.request.delete(`/api/recipes/${recipeId}`, { data: {}, headers });
    expect(deleted.ok()).toBe(true);

    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(`/menus/${menuId}`);
    const dish = page.getByRole('button', { name: `${recipe} 2 portions` });
    const remove = page.getByRole('dialog').getByRole('button', { name: 'Remove from menu' });
    const confirmation = page.getByRole('alertdialog', {
      name: `Remove ${recipe} from the menu?`,
    });

    await activate(dish);
    await activate(remove);
    await expect(confirmation).toContainText('It cannot be put back');
    await expectNoAccessibilityViolations(page);
    await activate(confirmation.getByRole('button', { name: 'Cancel' }));
    await expect(dish).toBeFocused();

    await activate(dish);
    await activate(remove);
    await activate(confirmation.getByRole('button', { name: 'Remove' }));
    await expect(confirmation).toBeHidden();
    await expect(dish).toBeHidden();
    await expect(page.getByRole('button', { name: 'Add dish' })).toBeFocused();
    await expect(page.getByRole('status').filter({ hasText: 'was removed' })).toHaveText(
      `${recipe} was removed`,
    );
    await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden();
  } finally {
    await page.request.delete(`/api/menus/${menuId}`, { data: {}, headers });
  }
});
