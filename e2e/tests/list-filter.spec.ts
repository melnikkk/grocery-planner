import { expect, test, type Page } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate, openShoppingList } from '../support/pages';

const viewport = { width: 360, height: 740 };

// Both browsers share a household, so each one plans its own weeks, across two months to
// make the heading long.
const years: Record<string, number> = { 'chromium-pixel': 2041, 'webkit-iphone': 2042 };

const topOf = async (page: Page, selector: string): Promise<number> =>
  (await page.locator(selector).last().boundingBox())?.y ?? 0;

test('the filter stays in view over a long list', async ({ baseURL, page }, testInfo) => {
  const suffix = testInfo.project.name;
  const year = years[suffix];
  if (year === undefined) {
    throw new Error(`No year for the project ${suffix}`);
  }
  const headers = { Origin: baseURL ?? '' };
  const create = async (path: string, data: object): Promise<string> => {
    const response = await page.request.post(`/api${path}`, { data, headers });
    expect(response.status()).toBe(201);
    const { id }: { id: string } = await response.json();
    return id;
  };
  const menuId = await create('/menus', {
    startDate: `${year}-09-28`,
    endDate: `${year}-10-28`,
  });
  const addExtra = (name: string, group: object) =>
    create(`/menus/${menuId}/list/items`, { name, quantity: null, group });
  const storeIds = await Promise.all(
    ['North', 'South', 'West'].map((side) =>
      create('/stores', { name: `${side} side grocer ${suffix}` }),
    ),
  );
  await Promise.all([
    ...storeIds.map((storeId, index) =>
      addExtra(`Filtered ${index} ${suffix}`, { kind: 'store', storeId }),
    ),
    ...Array.from({ length: 15 }, (_value, index) =>
      addExtra(`Scrolled ${index} ${suffix}`, { kind: 'any' }),
    ),
  ]);
  await page.setViewportSize(viewport);
  await openShoppingList(page, menuId);
  const filter = page.getByRole('navigation', { name: 'Show' });
  const anyStore = filter.getByRole('link', { name: 'Any store, 15 left' });
  const heading = page.getByRole('heading', { level: 1 });
  const expectNoSidewaysScroll = async (): Promise<void> => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  };

  await expect(filter.getByRole('link', { name: 'All, 18 left' })).toBeInViewport({ ratio: 1 });
  await expect(anyStore).not.toBeInViewport({ ratio: 1 });
  // One line of 32 px with the padding of its button. Two lines would be at least 64 px.
  await expect(heading).toHaveText(/^28 Sept? – 28 Oct$/);
  expect((await heading.boundingBox())?.height).toBeLessThan(64);
  await expectNoSidewaysScroll();

  await page.evaluate(() => window.scrollTo(0, 400));
  await expect(heading).not.toBeInViewport();
  expect((await filter.boundingBox())?.y).toBeCloseTo(0, 0);
  await expectNoAccessibilityViolations(page);

  // Each line is put behind a bar, and then gets the focus.
  const boxes = page.getByRole('checkbox');
  const behind = async (index: number, y: number) => {
    const box = boxes.nth(index);
    await box.evaluate((element, top) => {
      element.blur();
      window.scrollBy(0, element.getBoundingClientRect().top - top);
    }, y);
    await box.focus();
    const { y: top = 0, height = 0 } = (await box.boundingBox()) ?? {};
    return { top, bottom: top + height };
  };
  const filterBox = await filter.boundingBox();
  const below = await behind(8, 10);
  expect(below.top).toBeGreaterThanOrEqual((filterBox?.y ?? 0) + (filterBox?.height ?? 0));
  const above = await behind(8, 660);
  expect(above.bottom).toBeLessThanOrEqual(await topOf(page, 'main form'));

  await activate(anyStore);
  await expect(anyStore).toHaveAttribute('aria-current', 'true');
  await expect(anyStore).toBeInViewport({ ratio: 1 });
  await page.reload();
  await expect(anyStore).toBeInViewport({ ratio: 1 });
  await expectNoSidewaysScroll();

  await page.request.delete(`/api/menus/${menuId}`, { data: {}, headers });
  await Promise.all(
    storeIds.map((storeId) => page.request.delete(`/api/stores/${storeId}`, { data: {}, headers })),
  );
});
