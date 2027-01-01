import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate } from '../support/pages';

const tabs = [
  { label: 'Menus', path: '/menus' },
  { label: 'Recipes', path: '/recipes' },
  { label: 'Products', path: '/products' },
] as const;

// Both browsers share a household, so each one plans its own day.
const days: Record<string, { day: string; heading: RegExp; title: RegExp }> = {
  'chromium-pixel': { day: '2041-09-09', heading: /^9 Sept?$/, title: /^9 Sept? 2041$/ },
  'webkit-iphone': { day: '2042-10-10', heading: /^10 Oct$/, title: /^10 Oct 2042$/ },
};

test('the Shopping tab returns to the list used last', async ({ baseURL, page }, testInfo) => {
  const own = days[testInfo.project.name];
  if (own === undefined) {
    throw new Error(`No day for the project ${testInfo.project.name}`);
  }
  const headers = { Origin: baseURL ?? '' };
  const created = await page.request.post('/api/menus', {
    data: { startDate: own.day, endDate: own.day },
    headers,
  });
  expect(created.status()).toBe(201);
  const { id }: { id: string } = await created.json();
  await page.setViewportSize({ width: 360, height: 640 });
  const tab = (name: string) =>
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });
  const list = new RegExp(`/shopping/${id}$`);
  try {
    await page.goto(`/menus/${id}`);
    await activate(page.getByRole('link', { name: 'Shopping list' }));
    await expect(page).toHaveURL(list);
    await expect(tab('Shopping')).toHaveAttribute('aria-current', 'page');
    // The list is remembered once its menu has loaded, which the empty list shows.
    await expect(page.getByRole('link', { name: 'Go to the dishes' })).toBeVisible();

    await tab('Recipes').click();
    await expect(page).toHaveURL(/\/recipes$/);
    await tab('Shopping').click();
    await expect(page).toHaveURL(list);

    const dates = page
      .getByRole('heading', { level: 1 })
      .getByRole('button', { name: own.heading });
    expect((await dates.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await activate(dates);
    const sheet = page.getByRole('dialog', { name: 'Choose a menu' });
    await expect(sheet.getByRole('link', { name: own.title })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const box = await sheet.boundingBox();
    expect(box?.y).toBeGreaterThanOrEqual(0);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(640, 0);
    await expectNoAccessibilityViolations(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
    await activate(sheet.getByRole('button', { name: 'Cancel' }));
    await expect(sheet).toBeHidden();
    await expect(dates).toBeFocused();
  } finally {
    await page.request.delete(`/api/menus/${id}`, { data: {}, headers });
  }
});

test('opens on the Menus tab', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/menus$/);
  await expect(page.getByRole('heading', { name: 'Menus' })).toBeVisible();
});

test('the household opens from its circle and passes the accessibility check', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/recipes');
  const circle = page.getByRole('link', { name: 'Open Alder household' });
  expect((await circle.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await circle.click();
  await expect(page).toHaveURL(/\/household$/);
  await expect(page).toHaveTitle('Household | Grocery Planner');
  const heading = page.getByRole('heading', { name: 'Alder household' });
  await expect(heading).toBeVisible();
  await expectNoAccessibilityViolations(page);
  const back = page.getByRole('link', { name: 'Back to menus' });
  const backBox = await back.boundingBox();
  const headingBox = await heading.boundingBox();
  expect(backBox?.height).toBeGreaterThanOrEqual(44);
  expect((backBox?.y ?? Number.NaN) + (backBox?.height ?? 0) / 2).toBeCloseTo(
    (headingBox?.y ?? Number.NaN) + (headingBox?.height ?? 0) / 2,
    0,
  );
  await back.click();
  await expect(page).toHaveURL(/\/menus$/);
});

for (const tab of tabs) {
  test(`${tab.label} tab opens, survives a reload and passes the accessibility check`, async ({
    page,
  }) => {
    await page.goto('/menus');
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: tab.label })
      .click();
    await expect(page).toHaveURL(new RegExp(`${tab.path}$`));
    await expect(page.getByRole('heading', { name: tab.label })).toBeVisible();
    await expect(page).toHaveTitle(`${tab.label} | Grocery Planner`);
    await page.reload();
    await expect(page).toHaveURL(new RegExp(`${tab.path}$`));
    await expect(page.getByRole('heading', { name: tab.label })).toBeVisible();
    await expectNoAccessibilityViolations(page);
  });
}
