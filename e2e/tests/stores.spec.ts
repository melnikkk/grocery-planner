import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { ben, storageStatePath } from '../support/members';
import { activate, openStores } from '../support/pages';

test('a member adds, renames and deletes a store while another member watches', async ({
  browser,
  page,
}, testInfo) => {
  const name = `Corner shop ${testInfo.project.name}`;
  const newName = `Market ${testInfo.project.name}`;
  const benContext = await browser.newContext({ storageState: storageStatePath(ben) });
  try {
    const benPage = await benContext.newPage();
    await Promise.all([openStores(page), openStores(benPage)]);
    const row = (text: string) => page.getByRole('listitem').filter({ hasText: text });
    const benRow = (text: string) => benPage.getByRole('listitem').filter({ hasText: text });

    const addRow = page.getByRole('button', { name: 'Add a store' });
    const sheet = page.getByRole('dialog');
    const field = sheet.getByLabel('Name');
    await expect(page.getByRole('textbox')).toHaveCount(0);

    await activate(addRow);
    await expect(field).toBeFocused();
    await field.fill(name);
    await field.press('Enter');
    await expect(sheet).toBeHidden();
    await expect(addRow).toBeFocused();
    await expect(row(name)).toBeVisible();
    await expect(benRow(name)).toBeVisible();

    await activate(addRow);
    await field.fill(name.toUpperCase());
    await field.press('Enter');
    await expect(sheet.getByRole('alert')).toContainText('already has this name');
    await expect(field).toHaveValue(name.toUpperCase());
    await page.keyboard.press('Escape');
    await expect(addRow).toBeFocused();

    const storeRow = page.getByRole('button', { name, exact: true });
    await activate(storeRow);
    await expect(field).toBeFocused();
    await expectNoAccessibilityViolations(page);
    await field.fill(newName);
    await activate(sheet.getByRole('button', { name: 'Save' }));
    await expect(sheet).toBeHidden();
    const renamedRow = page.getByRole('button', { name: newName, exact: true });
    await expect(renamedRow).toBeFocused();
    await expect(benRow(newName)).toBeVisible();

    await activate(renamedRow);
    await field.press('Enter');
    await expect(sheet).toBeHidden();
    await expect(renamedRow).toBeFocused();

    await activate(renamedRow);
    await activate(sheet.getByRole('button', { name: 'Delete store' }));
    const warning = page.getByRole('alertdialog');
    await expect(sheet).toHaveCount(0);
    await activate(warning.getByRole('button', { name: 'Cancel' }));
    await expect(warning).toBeHidden();
    await expect(renamedRow).toBeFocused();

    await activate(renamedRow);
    await activate(sheet.getByRole('button', { name: 'Delete store' }));
    await activate(warning.getByRole('button', { name: 'Delete' }));
    await expect(row(newName)).toBeHidden();
    await expect(benRow(newName)).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Stores' })).toBeFocused();
  } finally {
    await benContext.close();
  }
});
