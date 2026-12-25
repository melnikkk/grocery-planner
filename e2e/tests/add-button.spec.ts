import { expect, test, type Locator } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { openMenus, openProducts, openRecipes } from '../support/pages';

// Both browsers share a household, so each one plans its own day.
const days: Record<string, string> = {
  'chromium-pixel': '2043-02-02',
  'webkit-iphone': '2044-03-03',
};

const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error('The element is not shown');
  }
  return { ...box, right: box.x + box.width, bottom: box.y + box.height };
};

test('the add button stays in one place and covers no row', async ({ baseURL, page }, testInfo) => {
  const day = days[testInfo.project.name];
  if (day === undefined) {
    throw new Error(`No day for the project ${testInfo.project.name}`);
  }
  await page.setViewportSize({ width: 360, height: 640 });
  await openProducts(page);
  const add = page.getByRole('button', { name: 'Add product' });
  const lastDelete = page.getByRole('button', { name: /^Delete / }).last();
  await expect(lastDelete).toBeAttached();
  const place = await boxOf(add);
  const tabBar = await boxOf(page.getByRole('navigation', { name: 'Main' }));
  expect(place.bottom).toBeLessThanOrEqual(tabBar.y);
  await expectNoAccessibilityViolations(page);

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await boxOf(add)).toEqual(place);
  expect((await boxOf(lastDelete)).bottom).toBeLessThanOrEqual(place.y);

  // A row that is focused while it is behind the button is brought above it.
  const behind = page.getByRole('button', { name: /^Edit / }).nth(20);
  await behind.evaluate((element, top) => {
    window.scrollBy(0, element.getBoundingClientRect().top - top);
  }, place.y);
  await behind.focus();
  await expect.poll(async () => (await boxOf(behind)).bottom).toBeLessThanOrEqual(place.y);

  const headers = { Origin: baseURL ?? '' };
  const created = await page.request.post('/api/menus', {
    data: { startDate: day, endDate: day },
    headers,
  });
  expect(created.status()).toBe(201);
  const { id }: { id: string } = await created.json();
  const expectSamePlace = async (control: Locator): Promise<void> => {
    const box = await boxOf(control);
    expect(box.right).toBe(place.right);
    expect(box.bottom).toBe(place.bottom);
    await expectNoAccessibilityViolations(page);
  };
  try {
    await openMenus(page);
    await expectSamePlace(page.getByRole('link', { name: 'Add menu' }));
    await openRecipes(page);
    await expectSamePlace(page.getByRole('link', { name: 'Add recipe' }));
    await page.goto(`/menus/${id}`);
    await expectSamePlace(page.getByRole('button', { name: 'Add dish' }));

    await page.setViewportSize({ width: 1000, height: 640 });
    const column = await boxOf(page.getByRole('main'));
    const button = await boxOf(page.getByRole('button', { name: 'Add dish' }));
    // The column has 24px of padding on each side.
    expect(button.right).toBeCloseTo(column.right - 24, 0);
  } finally {
    await page.request.delete(`/api/menus/${id}`, { data: {}, headers });
  }
});
