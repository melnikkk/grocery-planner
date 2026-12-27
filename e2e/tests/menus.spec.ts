import { expect, test, type Locator } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate, openMenus, openRecipes, typeText } from '../support/pages';

// Both browsers share a household, so each one plans its own days.
const periods: Record<string, { start: string; end: string; title: RegExp }> = {
  'chromium-pixel': {
    start: '2031-03-02',
    end: '2031-03-08',
    title: /^2 Mar 2031 – 8 Mar 2031$/,
  },
  'webkit-iphone': {
    start: '2032-04-05',
    end: '2032-04-11',
    title: /^5 Apr 2032 – 11 Apr 2032$/,
  },
};

const periodDays: Record<string, Array<string>> = {
  'chromium-pixel': [
    'Sun 2 Mar 2031',
    'Mon 3 Mar 2031',
    'Tue 4 Mar 2031',
    'Wed 5 Mar 2031',
    'Thu 6 Mar 2031',
    'Fri 7 Mar 2031',
    'Sat 8 Mar 2031',
  ],
  'webkit-iphone': [
    'Mon 5 Apr 2032',
    'Tue 6 Apr 2032',
    'Wed 7 Apr 2032',
    'Thu 8 Apr 2032',
    'Fri 9 Apr 2032',
    'Sat 10 Apr 2032',
    'Sun 11 Apr 2032',
  ],
};

const edgesOf = async (locator: Locator) => {
  const { y, height } = (await locator.boundingBox()) ?? { y: Number.NaN, height: 0 };
  return { top: y, bottom: y + height };
};

test('a member plans a menu, changes it and deletes it', async ({ page }, testInfo) => {
  const recipe = `Menu soup ${testInfo.project.name}`;
  const period = periods[testInfo.project.name];
  if (period === undefined) {
    throw new Error(`No dates for the project ${testInfo.project.name}`);
  }
  const range = period.title.source.slice(1, -1);
  const expectNoHorizontalScroll = async (): Promise<void> => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  };
  await page.setViewportSize({ width: 360, height: 740 });

  await openRecipes(page);
  await activate(page.getByRole('link', { name: 'Add recipe' }));
  await page.getByLabel('Name').fill(recipe);
  await page.getByLabel('Portions').fill('3');
  const dialog = page.getByRole('dialog');
  await activate(page.getByRole('button', { name: 'Add ingredient' }));
  await typeText(dialog.getByLabel('Search products'), 'buckwheat');
  await activate(dialog.getByRole('button', { name: 'Buckwheat', exact: true }));
  await activate(page.getByRole('button', { name: 'Save' }));
  await expect(page.getByRole('heading', { name: recipe })).toBeVisible();

  await openMenus(page);
  await activate(page.getByRole('link', { name: 'Add menu' }));
  await page.getByLabel('Start date').fill(period.end);
  await page.getByLabel('End date').fill(period.start);
  await activate(page.getByRole('button', { name: 'Save' }));
  await expect(page.getByRole('alert')).toHaveText('The end date cannot be before the start date');
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();
  await page.getByLabel('Start date').fill(period.start);
  await page.getByLabel('End date').fill(period.end);
  await activate(page.getByRole('button', { name: 'Save' }));
  await expect(page.getByRole('heading', { name: period.title })).toBeVisible();
  await expect(page.getByText(/No dishes yet/)).toBeVisible();

  const addToMenu = async (): Promise<void> => {
    await activate(page.getByRole('button', { name: 'Add dish' }));
    await typeText(dialog.getByLabel('Search recipes'), recipe);
    await activate(dialog.getByRole('button', { name: recipe }));
    await expect(dialog).toBeHidden();
  };
  const dishes = page.getByRole('button', { name: new RegExp(`^${recipe} \\d+ portions?$`) });
  await addToMenu();
  await addToMenu();
  await expect(dishes).toHaveText([`${recipe}3 portions`, `${recipe}3 portions`]);

  const more = dialog.getByRole('button', { name: 'More portions' });
  const fewer = dialog.getByRole('button', { name: 'Fewer portions' });
  const count = dialog.getByRole('status');
  // Reloading would cancel a change that is still being sent.
  const saved = page.waitForResponse(
    (response) => response.request().postData() === JSON.stringify({ portions: 5 }),
  );
  await activate(dishes.first());
  await activate(fewer);
  await expect(count).toHaveText('2');
  await activate(more);
  await expect(count).toHaveText('3');
  await activate(more);
  await expect(count).toHaveText('4');
  await activate(more);
  await expect(count).toHaveText('5');
  expect((await saved).status()).toBe(200);
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();
  await activate(dialog.getByRole('button', { name: 'Done' }));
  await expect(dishes.first()).toBeFocused();
  await expect(dishes).toHaveText([`${recipe}5 portions`, `${recipe}3 portions`]);
  await page.reload();
  await expect(dishes).toHaveText([`${recipe}5 portions`, `${recipe}3 portions`]);
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();

  const anyDay = page.getByRole('heading', { level: 2, name: 'Any day' });
  const dayHeadings = page.getByRole('heading', { level: 2 });
  const allDays = periodDays[testInfo.project.name] ?? [];
  const [firstDay, freeDay] = allDays;
  const lastDay = allDays.at(-1);
  if (firstDay === undefined || freeDay === undefined || lastDay === undefined) {
    throw new Error(`No days for the project ${testInfo.project.name}`);
  }
  const chooseDay = async (name: string): Promise<void> => {
    await dialog.getByRole('radio', { name }).press('Space');
  };
  // The sheet must stay modal, also while its dish moves among the rows.
  const modal = page.locator('dialog:modal');
  // No dish has a day yet, so the list has no headings.
  await expect(dayHeadings).toHaveCount(0);
  // Another member moves the second dish above the one whose sheet is open here.
  const other = await page.context().newPage();
  await other.goto(page.url());
  await activate(dishes.first());
  await activate(other.getByRole('button', { name: `${recipe} 3 portions` }));
  await other.getByRole('dialog').getByRole('radio', { name: lastDay }).press('Space');
  await expect(
    page.getByRole('main').getByRole('heading', { level: 2, includeHidden: true }),
  ).toHaveText([...allDays, 'Any day']);
  await expect(modal).toBeVisible();
  await other.close();

  await chooseDay(firstDay);
  await expect(
    page.getByRole('main').getByRole('heading', { level: 2, includeHidden: true }),
  ).toHaveText(allDays);
  await expect(modal).toBeVisible();
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();
  await activate(dialog.getByRole('button', { name: 'Done' }));
  await expect(dishes.first()).toBeFocused();
  await expect(anyDay).toBeHidden();
  await activate(dishes.first());
  await chooseDay('Any day');
  await activate(dialog.getByRole('button', { name: 'Done' }));
  await expect(dayHeadings).toHaveText([...allDays, 'Any day']);
  await expect(dishes.last()).toBeFocused();
  await activate(dishes.last());
  await chooseDay(firstDay);
  await activate(dialog.getByRole('button', { name: 'Done' }));
  await expect(dayHeadings).toHaveText(allDays);
  await page.reload();
  await expect(dayHeadings).toHaveText(allDays);

  // A free day is filled from its own plus.
  const plus = page.getByRole('button', { name: `Add a dish on ${freeDay}` });
  await activate(plus);
  await expect(dialog.getByRole('heading', { name: `Add a dish on ${freeDay}` })).toBeVisible();
  await expectNoAccessibilityViolations(page);
  await typeText(dialog.getByLabel('Search recipes'), recipe);
  await activate(dialog.getByRole('button', { name: recipe }));
  await expect(dialog).toBeHidden();
  await expect(plus).toBeFocused();
  await expect(dishes).toHaveCount(3);
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();
  await activate(dishes.nth(1));
  await expect(dialog.getByRole('radio', { name: freeDay })).toBeChecked();
  await activate(dialog.getByRole('button', { name: 'Remove from menu' }));
  await activate(page.getByRole('button', { name: 'Dismiss' }));
  await expect(dishes).toHaveCount(2);

  // The dates in its name change along the way.
  const menuDots = page.getByRole('button', { name: /^More actions for / });
  const changeDates = async (): Promise<void> => {
    await activate(menuDots);
    await activate(dialog.getByRole('link', { name: 'Change dates' }));
  };
  await changeDates();
  await expect(page.getByLabel('End date')).toHaveValue(period.end);
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();
  await page.getByLabel('End date').fill(period.start);
  await activate(page.getByRole('button', { name: 'Save' }));
  await expect(dayHeadings).toHaveText([firstDay, 'Any day']);
  await expect(dishes).toHaveCount(2);
  await changeDates();
  await page.getByLabel('End date').fill(period.end);
  await activate(page.getByRole('button', { name: 'Save' }));
  await expect(page.getByRole('heading', { name: period.title })).toBeVisible();
  await expect(dayHeadings).toHaveText([...allDays, 'Any day']);

  const addDish = page.getByRole('button', { name: 'Add dish' });
  const remove = dialog.getByRole('button', { name: 'Remove from menu' });
  const notice = page.getByText(`${recipe} was removed`, { exact: true }).first();
  await activate(dishes.last());
  await activate(remove);
  await expect(addDish).toBeFocused();
  await expect(dishes).toHaveCount(1);
  await expect(notice).toBeVisible();
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();
  // On a low screen the notice stays above the button, and the end of the list can clear it.
  const lastPlus = page.getByRole('button', { name: `Add a dish on ${lastDay}` });
  await page.setViewportSize({ width: 360, height: 420 });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const noticeBox = await edgesOf(notice.locator('..'));
  expect((await edgesOf(lastPlus)).bottom).toBeLessThanOrEqual(noticeBox.top);
  expect(noticeBox.bottom).toBeLessThanOrEqual((await edgesOf(addDish)).top);
  await page.evaluate(() => window.scrollTo(0, 0));
  const atTop = await edgesOf(notice.locator('..'));
  expect(atTop.bottom).toBeLessThanOrEqual((await edgesOf(addDish)).top);
  await dishes.last().focus();
  await expect
    .poll(async () => (await edgesOf(dishes.last())).bottom)
    .toBeLessThanOrEqual(atTop.top);
  await page.setViewportSize({ width: 360, height: 740 });
  await activate(page.getByRole('button', { name: 'Undo' }));
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden();
  await expect(addDish).toBeFocused();
  await expect(dishes).toHaveText([`${recipe}5 portions`, `${recipe}3 portions`]);
  await expect(dayHeadings).toHaveText([...allDays, 'Any day']);

  // Without dishes the list has nothing to buy, and undoing brings the ingredient back.
  const listLink = page.getByRole('link', { name: /^Shopping list/ });
  const withBoth = await listLink.textContent();
  await activate(dishes.last());
  await activate(remove);
  await expect(dishes).toHaveCount(1);
  await activate(dishes.first());
  await activate(remove);
  await expect(dishes).toHaveCount(0);
  await expect(listLink).not.toHaveText(withBoth ?? '');
  await activate(page.getByRole('button', { name: 'Undo' }));
  await expect(dishes).toHaveText([`${recipe}5 portions`]);
  await expect(listLink).toHaveText(withBoth ?? '');
  await activate(dishes.first());
  await activate(remove);
  await activate(page.getByRole('button', { name: 'Dismiss' }));
  await expect(addDish).toBeFocused();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden();
  await activate(addDish);
  await typeText(dialog.getByLabel('Search recipes'), recipe);
  await activate(dialog.getByRole('button', { name: recipe }));
  await expect(dishes).toHaveCount(1);
  // The live update can show the dish before the dialog closes.
  await expect(dialog).toBeHidden();

  await activate(page.getByRole('link', { name: 'Back to menus' }));
  const link = page.getByRole('link', { name: new RegExp(`^${range}`) });
  await expect(link).toContainText(recipe);
  await expect(link).toContainText('0 of 1 bought');
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();

  const dots = page.getByRole('button', { name: new RegExp(`^More actions for ${range}$`) });
  await activate(dots);
  await expectNoAccessibilityViolations(page);
  await activate(dialog.getByRole('button', { name: 'Cancel' }));
  await expect(dots).toBeFocused();
  await activate(dots);
  await activate(dialog.getByRole('button', { name: 'Delete' }));
  await activate(page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }));
  await expect(dots).toBeFocused();
  await activate(dots);
  await activate(dialog.getByRole('link', { name: 'Open shopping list' }));
  await expect(page).toHaveURL(/\/shopping\//);
  await expect(page.getByRole('listitem').filter({ hasText: 'Buckwheat' })).toBeVisible();
  const tick = page.waitForResponse((response) => response.request().method() === 'PATCH');
  await page.getByRole('checkbox', { name: 'Buckwheat' }).check();
  expect((await tick).status()).toBe(200);
  await openMenus(page);
  await expect(link).toContainText('Shopping done');
  await expectNoAccessibilityViolations(page);
  await expectNoHorizontalScroll();

  await openRecipes(page);
  const recipeDots = page.getByRole('button', { name: `More actions for ${recipe}` });
  await activate(recipeDots);
  await expectNoAccessibilityViolations(page);
  await activate(dialog.getByRole('button', { name: 'Add to a menu' }));
  await activate(dialog.getByRole('button', { name: 'Cancel' }));
  await expect(recipeDots).toBeFocused();
  await activate(recipeDots);
  await activate(dialog.getByRole('button', { name: 'Add to a menu' }));
  await dialog.getByLabel('Menu').selectOption({ label: range });
  await activate(dialog.getByRole('button', { name: 'Add to menu' }));
  await expect(dialog.getByRole('button', { name: 'Done' })).toBeFocused();
  await expect(dialog.getByRole('status')).toContainText('Added to');
  await expectNoAccessibilityViolations(page);
  await activate(dialog.getByRole('link', { name: 'Open menu' }));
  await expect(dishes).toHaveCount(2);

  await activate(menuDots);
  await expectNoAccessibilityViolations(page);
  await activate(dialog.getByRole('button', { name: 'Delete' }));
  const warning = page.getByRole('alertdialog');
  await expect(warning).toContainText('Its shopping list is deleted too');
  await expectNoAccessibilityViolations(page);
  await activate(warning.getByRole('button', { name: 'Delete' }));
  await expect(page).toHaveURL(/\/menus$/);
  await expect(link).toBeHidden();
});
