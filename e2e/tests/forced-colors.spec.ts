import { expect, test, type Locator } from '@playwright/test';
import { openHousehold } from '../support/pages';

// Windows high contrast is such a mode: the browser replaces our colors with a few of its own.
test.skip(({ browserName }) => browserName === 'webkit', 'Safari has no forced colors');
test.use({ contextOptions: { forcedColors: 'active' } });

const cssOf = (locator: Locator, property: string): Promise<string> =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

test('a tick can be seen with forced colors', async ({ page }) => {
  await page.goto('/products');
  await page.getByRole('button', { name: 'Select several' }).click();
  const checkbox = page.getByRole('checkbox').first();
  await checkbox.click();

  const tick = checkbox.locator('xpath=following-sibling::*[name()="svg"]');
  await expect(tick).toBeVisible();
  expect(await cssOf(tick, 'color')).toBe(await cssOf(page.locator('body'), 'color'));
});

test('a switch and its position can be seen with forced colors', async ({ page }) => {
  await openHousehold(page);
  const control = page.getByRole('switch', { name: 'Match my phone' });
  const thumb = control.locator('span');
  const background = await cssOf(control, 'background-color');

  await expect(control).toHaveCSS('border-top-width', '1px');
  expect(await cssOf(control, 'border-top-color')).not.toBe(background);
  expect(await cssOf(thumb, 'background-color')).not.toBe(background);
});
