import { expect, test, type APIResponse } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate, openShoppingList, typeText } from '../support/pages';

// Both browsers share a household, so each one plans its own days.
const days: Record<string, string> = {
  'chromium-pixel': '2035-03-05',
  'webkit-iphone': '2036-04-07',
};

const createdId = async (response: APIResponse): Promise<string> => {
  expect(response.status()).toBe(201);
  const { id }: { id: string } = await response.json();
  return id;
};

test('a member adds extras and adjusts the list', async ({ baseURL, page }, testInfo) => {
  const suffix = testInfo.project.name;
  const day = days[suffix];
  if (day === undefined) {
    throw new Error(`No day for the project ${suffix}`);
  }
  const headers = { Origin: baseURL ?? '' };
  const create = async (path: string, data: object): Promise<string> =>
    createdId(await page.request.post(`/api${path}`, { data, headers }));
  const store = `Corner ${suffix}`;
  const storeId = await create('/stores', { name: store });
  const flour = `Adjusted flour ${suffix}`;
  const productId = await create('/products', {
    name: flour,
    unit: 'g',
    storeId,
    buyFresh: false,
    buyOften: false,
    pack: { amount: 1, unit: 'kg' },
    brandNote: null,
  });
  const recipeId = await create('/recipes', {
    name: `Adjusted bread ${suffix}`,
    portions: 1,
    sourceUrl: null,
    note: null,
    ingredients: [{ productId, quantity: { amount: 750, unit: 'g' } }],
  });
  const menuId = await create('/menus', { startDate: day, endDate: day });
  await create(`/menus/${menuId}/dishes`, { recipeId });
  const expectAccessibleAndNarrow = async (): Promise<void> => {
    await expectNoAccessibilityViolations(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  };
  await page.setViewportSize({ width: 360, height: 740 });
  await openShoppingList(page, menuId);
  const dialog = page.getByRole('dialog');
  const group = page.getByRole('region', { name: store });
  const atHome = page.getByRole('region', { name: 'Already at home' });
  const flourLine = page.getByRole('listitem').filter({ hasText: flour });

  const field = page.getByRole('textbox', { name: 'Add to the list' });
  await typeText(field, `Napkins ${suffix}`);
  await page.getByRole('group', { name: 'Buy at' }).getByText(store).click();
  await expect(page.getByRole('radio', { name: store })).toBeChecked();
  await expectAccessibleAndNarrow();
  await activate(page.getByRole('button', { name: `Add “Napkins ${suffix}” just once` }));
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
  const napkinsLine = group.getByRole('listitem').filter({ hasText: 'Napkins' });
  await expect(napkinsLine).toBeVisible();
  await expect(napkinsLine).not.toContainText('Extra');

  await activate(page.getByRole('button', { name: `More actions for Napkins ${suffix}` }));
  await expectAccessibleAndNarrow();
  const sheet = await dialog.boundingBox();
  expect((sheet?.y ?? 0) + (sheet?.height ?? 0)).toBeCloseTo(740, 0);
  await activate(dialog.getByRole('button', { name: 'Edit' }));
  await dialog.getByLabel('Name').fill(`Candles ${suffix}`);
  await dialog.getByLabel('Amount').fill('6');
  await activate(dialog.getByRole('button', { name: 'Save' }));
  await expect(dialog).toBeHidden();
  await expect(group).toContainText(`Candles ${suffix}`);
  await expect(group).toContainText('6 pcs');

  const moreFlour = page.getByRole('button', { name: `More actions for ${flour}` });
  await activate(moreFlour);
  await activate(dialog.getByRole('button', { name: 'Change amount' }));
  await expect(dialog.getByLabel('Amount')).toHaveValue('750');
  await dialog.getByLabel('Amount').fill('1500');
  await expectAccessibleAndNarrow();
  await activate(dialog.getByRole('button', { name: 'Save' }));
  await expect(dialog).toBeHidden();
  await expect(flourLine).toContainText('1.5 kg (2 × 1 kg)');
  await expect(flourLine).toContainText('Edited · the menu needs 750 g');
  await expect(moreFlour).toBeFocused();

  await activate(moreFlour);
  await activate(dialog.getByRole('button', { name: 'Change amount' }));
  await activate(dialog.getByRole('button', { name: 'Use calculated amount' }));
  await expect(dialog).toBeHidden();
  await expect(flourLine).toContainText('750 g (1 × 1 kg)');
  await expect(flourLine).not.toContainText('Edited');

  const fold = atHome.getByRole('button', { name: /^Already at home/ });
  await activate(page.getByRole('link', { name: 'Check what’s at home' }));
  await expect(page.getByRole('heading', { name: 'What do you have?' })).toBeVisible();
  await expect(flourLine).toContainText('750 g (1 × 1 kg)');
  await expectAccessibleAndNarrow();
  await activate(page.getByRole('button', { name: `Have it: ${flour}` }));
  await expect(page.getByRole('button', { name: `At home: ${flour}, undo` })).toBeFocused();
  await expectAccessibleAndNarrow();
  await activate(page.getByRole('link', { name: 'Done, 1 left to buy' }));
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await expect(fold).toContainText(flour);
  await expectAccessibleAndNarrow();
  await activate(fold);
  await expectAccessibleAndNarrow();
  await activate(atHome.getByRole('button', { name: `Put back ${flour}` }));
  await expect(group).toContainText(flour);
  await expect(atHome).toBeHidden();

  await page.route('**/api/list-items/*', (route) => route.abort());
  await activate(moreFlour);
  await activate(dialog.getByRole('button', { name: 'Already at home' }));
  await expect(flourLine).toContainText(`${flour} was not saved`);
  await expect(group).toContainText(flour);
  await expectAccessibleAndNarrow();
  await page.unroute('**/api/list-items/*');
  await activate(page.getByRole('button', { name: `Try again to save ${flour}` }));
  await expect(atHome).toContainText(flour);
  await expect(group).not.toContainText(flour);
  await activate(fold);
  await expectAccessibleAndNarrow();

  await activate(atHome.getByRole('button', { name: `Put back ${flour}` }));
  await expect(group).toContainText(flour);
  await expect(atHome).toBeHidden();

  await activate(page.getByRole('button', { name: `More actions for Candles ${suffix}` }));
  await activate(dialog.getByRole('button', { name: 'Delete' }));
  await expect(dialog).toBeHidden();
  await expect(group).not.toContainText('Candles');

  await page.request.delete(`/api/menus/${menuId}`, { data: {}, headers });
});
