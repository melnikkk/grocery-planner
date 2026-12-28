import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { ben, storageStatePath } from '../support/members';
import { activate, openHousehold, openRestrictions, typeText } from '../support/pages';

test('a member records what a child cannot eat while another member watches', async ({
  baseURL,
  browser,
  page,
}, testInfo) => {
  const suffix = testInfo.project.name;
  const child = `Mia ${suffix}`;
  const peanuts = `Peanuts ${suffix}`;
  const headers = { Origin: baseURL ?? '' };
  const response = await page.request.post('/api/products', {
    data: {
      name: peanuts,
      unit: 'g',
      storeId: null,
      buyFresh: false,
      buyOften: false,
      pack: null,
      brandNote: null,
    },
    headers,
  });
  const { id: productId }: { id: string } = await response.json();
  const deleteProduct = () =>
    page.request.delete(`/api/products/${productId}`, { data: {}, headers });
  const benContext = await browser.newContext({ storageState: storageStatePath(ben) });
  try {
    await page.setViewportSize({ width: 360, height: 740 });
    const benPage = await benContext.newPage();
    await openRestrictions(benPage);
    await openHousehold(page);
    await activate(page.getByRole('link', { name: 'Allergies and dislikes' }));
    const section = page.getByRole('region', { name: child });
    const benSection = benPage.getByRole('region', { name: child });

    await activate(page.getByRole('button', { name: 'Add a person without the app' }));
    await expect(page.getByLabel('Name')).toBeFocused();
    await page.getByLabel('Name').fill(child);
    await page.getByLabel('Name').press('Enter');
    await expect(section).toBeVisible();
    await expect(benSection).toBeVisible();

    await activate(section.getByRole('button', { name: /^Add an allergy or dislike/ }));
    await typeText(page.getByRole('searchbox', { name: 'Search products' }), peanuts);
    await activate(page.getByRole('button', { name: peanuts }));
    await expectNoAccessibilityViolations(page);
    await activate(page.getByRole('button', { name: 'Allergy', exact: true }));
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(section.getByRole('listitem')).toContainText('Allergy');
    await expect(benSection.getByRole('listitem')).toContainText(peanuts);
    await expectNoAccessibilityViolations(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );

    const refused = await deleteProduct();
    expect(refused.status()).toBe(409);
    expect(await refused.json()).toMatchObject({ error: { details: { people: [child] } } });

    await activate(section.getByRole('button', { name: new RegExp(`^${peanuts}`) }));
    await activate(page.getByRole('button', { name: 'Change to dislike' }));
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(benSection.getByRole('listitem')).toContainText('Dislike');

    await activate(page.getByRole('button', { name: `Edit or remove ${child}` }));
    await activate(page.getByRole('button', { name: 'Remove person' }));
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(section).toBeHidden();
    await expect(benSection).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  } finally {
    await benContext.close();
    const people: Array<{ id: string; name: string }> = await (
      await page.request.get('/api/people')
    ).json();
    await Promise.all(
      people
        .filter(({ name }) => name === child)
        .map(({ id }) => page.request.delete(`/api/people/${id}`, { data: {}, headers })),
    );
    await deleteProduct();
  }
});
