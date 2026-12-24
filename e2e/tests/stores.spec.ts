import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { ben, storageStatePath } from '../support/members';
import { activate, openHousehold } from '../support/pages';

test('a member adds, renames and deletes a store while another member watches', async ({
  browser,
  page,
}, testInfo) => {
  const name = `Corner shop ${testInfo.project.name}`;
  const newName = `Market ${testInfo.project.name}`;
  const benContext = await browser.newContext({ storageState: storageStatePath(ben) });
  try {
    const benPage = await benContext.newPage();
    await Promise.all([openHousehold(page), openHousehold(benPage)]);
    const row = (text: string) => page.getByRole('listitem').filter({ hasText: text });
    const benRow = (text: string) => benPage.getByRole('listitem').filter({ hasText: text });

    await page.getByLabel('Add a store').fill(name);
    await activate(page.getByRole('button', { name: 'Add store' }));
    await expect(row(name)).toBeVisible();
    await expect(benRow(name)).toBeVisible();

    await page.getByLabel('Add a store').fill(name.toUpperCase());
    await activate(page.getByRole('button', { name: 'Add store' }));
    await expect(page.getByRole('alert')).toContainText('already has this name');
    await expect(page.getByLabel('Add a store')).toHaveValue(name.toUpperCase());

    await activate(page.getByRole('button', { name: `Rename ${name}` }));
    await expectNoAccessibilityViolations(page);
    await page.getByRole('dialog').getByLabel('Name').fill(newName);
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(row(newName)).toBeVisible();
    await expect(benRow(newName)).toBeVisible();

    await activate(page.getByRole('button', { name: `Delete ${newName}` }));
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(row(newName)).toBeHidden();
    await expect(benRow(newName)).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Stores' })).toBeFocused();
  } finally {
    await benContext.close();
  }
});
