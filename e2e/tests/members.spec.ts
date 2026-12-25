import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { ben, cleo, dan, storageStatePath } from '../support/members';
import { activate, openHousehold } from '../support/pages';
import { signInThroughApi } from '../support/sign-in';

const addPerson = async (page: Page, email: string): Promise<void> => {
  await activate(page.getByRole('button', { name: 'Add a person' }));
  await expect(page.getByRole('dialog').getByLabel('Email')).toBeFocused();
  await page.getByRole('dialog').getByLabel('Email').fill(email);
  await activate(page.getByRole('dialog').getByRole('button', { name: 'Save' }));
};

const memberRow = (page: Page, text: string): Locator =>
  page.getByRole('listitem').filter({ hasText: text });

const memberButton = (page: Page, name: string): Locator =>
  page.getByRole('button', { name: new RegExp(`^${name}`) });

const openRemoval = async (page: Page, name: string): Promise<void> => {
  await activate(memberButton(page, name));
  await activate(page.getByRole('dialog').getByRole('button', { name: 'Remove from household' }));
};

const confirmRemoval = async (page: Page, name: string): Promise<void> => {
  await openRemoval(page, name);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
};

test('a member adds and removes a person while another member watches', async ({
  browser,
  page,
}, testInfo) => {
  const email = `guest-${testInfo.project.name}@example.com`;
  const violations: Array<string> = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
  const benContext = await browser.newContext({ storageState: storageStatePath(ben) });
  try {
    const benPage = await benContext.newPage();
    await Promise.all([openHousehold(page), openHousehold(benPage)]);
    await expect(page.getByText('Alder household')).toBeVisible();
    await expect(page.getByText('Ana Alder (you)')).toBeVisible();

    await addPerson(page, email);
    await expect(memberRow(page, email)).toBeVisible();
    await expect(memberRow(benPage, email)).toBeVisible();

    await addPerson(page, email);
    await expect(page.getByRole('alert')).toContainText('already belongs to a member');
    await expect(page.getByRole('dialog').getByLabel('Email')).toHaveValue(email);
    await expectNoAccessibilityViolations(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Add a person' })).toBeFocused();

    const person = memberButton(page, email);
    await expect(person).toHaveCSS('cursor', 'pointer');
    await activate(person);
    await expect(page.getByRole('dialog', { name: email })).toBeVisible();
    await expectNoAccessibilityViolations(page);
    await activate(page.getByRole('dialog').getByRole('button', { name: 'Remove from household' }));
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await expectNoAccessibilityViolations(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(memberRow(page, email)).toBeVisible();

    await confirmRemoval(page, email);
    await expect(memberRow(page, email)).toBeHidden();
    await expect(memberRow(benPage, email)).toBeHidden();
    expect(violations).toEqual([]);
  } finally {
    await benContext.close();
  }
});

test('keyboard focus stays visible and returns when the dialog closes', async ({
  page,
}, testInfo) => {
  const email = `keyboard-${testInfo.project.name}@example.com`;
  await openHousehold(page);
  await addPerson(page, email);
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Add a person' })).toBeFocused();
  const person = memberButton(page, email);
  const sheet = page.getByRole('dialog');
  const remove = sheet.getByRole('button', { name: 'Remove from household' });

  await person.focus();
  await page.keyboard.press('Enter');
  await expect(remove).toBeFocused();
  await activate(sheet.getByRole('button', { name: 'Cancel' }));
  await expect(person).toBeFocused();
  await expect(person).toHaveCSS('outline-style', 'solid');
  await expect(person).toHaveCSS('outline-width', '2px');

  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(person).toBeFocused();

  await person.click();
  await page.keyboard.press('Escape');
  await expect(person).toBeFocused();

  await confirmRemoval(page, email);
  await expect(person).toBeHidden();
  await expect(page.getByRole('heading', { name: 'People' })).toBeFocused();
});

test('the page does not scroll behind the dialog', async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== 'chromium-pixel',
    'Safari does not support this yet, and Playwright has no mouse wheel in mobile WebKit',
  );
  await page.setViewportSize({ width: 360, height: 500 });
  await openHousehold(page);
  await openRemoval(page, 'Ben Alder');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  const before = await page.evaluate(() => window.scrollY);

  await page.mouse.move(180, 20);
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(300);

  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test('a removed person loses access at once', async ({ browser, baseURL }, testInfo) => {
  test.skip(
    testInfo.project.name !== 'chromium-pixel',
    'Both projects share one database, and this removes a seeded member',
  );
  const signedOut = { storageState: { cookies: [], origins: [] } };
  const cleoContext = await browser.newContext(signedOut);
  const danContext = await browser.newContext(signedOut);
  try {
    await signInThroughApi(cleoContext, baseURL, cleo);
    await signInThroughApi(danContext, baseURL, dan);
    const cleoPage = await cleoContext.newPage();
    const danPage = await danContext.newPage();
    await Promise.all([openHousehold(cleoPage), openHousehold(danPage)]);
    await expect(danPage.getByText('Birch household')).toBeVisible();

    await confirmRemoval(cleoPage, 'Dan Birch');

    await expect(danPage.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    await expect(danPage.getByText('Birch household')).toBeHidden();
    await expect(cleoPage.getByText('The last member cannot be removed.')).toBeVisible();

    await addPerson(cleoPage, dan.email);
    await expect(memberRow(cleoPage, dan.email)).toBeVisible();
  } finally {
    await cleoContext.close();
    await danContext.close();
  }
});
