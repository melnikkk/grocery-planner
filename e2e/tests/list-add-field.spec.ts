import { expect, test, type Page } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { openShoppingList, typeText } from '../support/pages';

const viewport = { width: 360, height: 740 };

// Both browsers share a household, so each one plans its own day.
const days: Record<string, string> = {
  'chromium-pixel': '2039-03-05',
  'webkit-iphone': '2040-04-07',
};

const bottomOf = async (page: Page, selector: string): Promise<{ top: number; bottom: number }> => {
  const box = await page.locator(selector).last().boundingBox();
  return { top: box?.y ?? 0, bottom: (box?.y ?? 0) + (box?.height ?? 0) };
};

// The bar covers the one pixel border of the tabs, which are drawn above it.
const expectBarAboveTabs = async (page: Page): Promise<void> => {
  const bar = await bottomOf(page, 'main form');
  const tabs = await bottomOf(page, 'nav[aria-label="Main"]');
  expect(Math.abs(bar.bottom - tabs.top)).toBeLessThanOrEqual(1);
};

test('the add field stays above the tabs', async ({ baseURL, page }, testInfo) => {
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
  const menuId = await create('/menus', { startDate: day, endDate: day });
  await page.setViewportSize(viewport);
  await openShoppingList(page, menuId);
  const field = page.getByRole('textbox', { name: 'Add to the list' });
  await expect(field).toBeVisible();
  await expectBarAboveTabs(page);

  const names = Array.from(
    { length: 20 },
    (_value, index) => `Thing ${String(index).padStart(2, '0')} ${suffix}`,
  );
  await Promise.all(
    names.map((name) =>
      create(`/menus/${menuId}/list/items`, { name, quantity: null, group: { kind: 'any' } }),
    ),
  );
  await expect(page.getByRole('region', { name: 'Any store' }).getByRole('listitem')).toHaveCount(
    names.length,
  );
  await expectBarAboveTabs(page);

  await typeText(field, 'Coffee');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const lastLine = await bottomOf(page, 'main section li');
  const bar = await bottomOf(page, 'main form');
  expect(lastLine.bottom).toBeLessThanOrEqual(bar.top);
  await expectBarAboveTabs(page);
  await expectNoAccessibilityViolations(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  await field.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Coffee' })).toHaveText(
    'Coffee was added to Any store',
  );
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();

  await page.request.delete(`/api/menus/${menuId}`, { data: {}, headers });
});
