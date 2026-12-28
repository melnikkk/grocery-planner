import { expect, test, type APIResponse, type Browser, type Page } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { ben, storageStatePath } from '../support/members';
import { activate, openShoppingList } from '../support/pages';

const viewport = { width: 360, height: 740 };

// Both browsers share a household, so each test of each one plans its own day.
const years: Record<string, number> = { 'chromium-pixel': 2037, 'webkit-iphone': 2038 };

const createdId = async (response: APIResponse): Promise<string> => {
  expect(response.status()).toBe(201);
  const { id }: { id: string } = await response.json();
  return id;
};

const creator =
  (page: Page, baseURL: string | undefined) =>
  async (path: string, data: object): Promise<string> =>
    createdId(await page.request.post(`/api${path}`, { data, headers: { Origin: baseURL ?? '' } }));

const plannedMenu = async (page: Page, baseURL: string | undefined, month: string) => {
  const { name } = test.info().project;
  const year = years[name];
  if (year === undefined) {
    throw new Error(`No year for the project ${name}`);
  }
  const create = creator(page, baseURL);
  const day = `${year}-${month}-01`;
  const menuId = await create('/menus', { startDate: day, endDate: day });
  const addExtra = (extra: string, storeId: string | null = null) =>
    create(`/menus/${menuId}/list/items`, {
      name: extra,
      quantity: null,
      group: storeId === null ? { kind: 'any' } : { kind: 'store', storeId },
    });
  return { create, menuId, addExtra, suffix: name };
};

const openAsBen = async (browser: Browser, menuId: string) => {
  const context = await browser.newContext({
    storageState: storageStatePath(ben),
    viewport,
    // One phone in each theme.
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  await openShoppingList(page, menuId);
  return { context, page };
};

const box = (page: Page, name: string) => page.getByRole('checkbox', { name });

const saved = (page: Page) =>
  page.waitForResponse(
    (response) =>
      response.request().method() === 'PATCH' && response.url().includes('/api/list-items/'),
  );

const expectAccessibleAndNarrow = async (page: Page): Promise<void> => {
  await expectNoAccessibilityViolations(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
};

test('two members shop one list at the same time', async ({ baseURL, browser, page }) => {
  const { create, menuId, addExtra, suffix } = await plannedMenu(page, baseURL, '01');
  const store = `The wholesale market next to the old river harbour ${suffix}`;
  const storeId = await create('/stores', { name: store });
  const long = `Extraordinarilylongunbrokennameofaveryparticularkindofkitchenpaper ${suffix}`;
  const napkins = `Shared napkins ${suffix}`;
  const productId = await create('/products', {
    name: `Shared flour ${suffix}`,
    unit: 'g',
    storeId,
    buyFresh: false,
    buyOften: false,
    pack: null,
    brandNote: null,
  });
  const recipeId = await create('/recipes', {
    name: `Shared bread ${suffix}`,
    portions: 1,
    sourceUrl: null,
    note: null,
    ingredients: [{ productId, quantity: { amount: 750, unit: 'g' } }],
  });
  await create(`/menus/${menuId}/dishes`, { recipeId });
  await addExtra(long, storeId);
  await addExtra(napkins);
  await page.setViewportSize(viewport);
  await openShoppingList(page, menuId);
  const other = await openAsBen(browser, menuId);
  try {
    const group = page.getByRole('region', { name: store });

    await page.getByText(long).click();
    await expect(box(page, long)).toBeChecked();
    await expect(box(other.page, long)).toBeChecked();
    await expect(group).toContainText('1 of 2 taken');
    await expect(other.page.getByRole('region', { name: store })).toContainText('1 of 2 taken');
    await expect(group.getByRole('listitem').last()).toContainText(long);
    await expectAccessibleAndNarrow(page);

    await box(page, long).uncheck();
    await box(page, long).check();
    await box(page, long).focus();
    await box(page, long).press('Space');
    await expect(box(page, long)).not.toBeChecked();
    await expect(box(page, long)).toBeFocused();
    await expect(box(other.page, long)).not.toBeChecked();

    await activate(page.getByRole('link', { name: store }));
    await expect(page).toHaveURL(new RegExp(`group=${storeId}`));
    const alsoHere = page.getByRole('region', { name: 'You can also get here' });
    await expect(alsoHere).toContainText('0 of 1 taken');
    await expect(box(page, napkins)).toBeVisible();
    await activate(other.page.getByRole('link', { name: 'Any store' }));
    await expect(box(other.page, long)).toBeHidden();
    await expect(box(page, long)).toBeVisible();
    await box(other.page, napkins).check();
    await expect(box(page, napkins)).toBeChecked();
    await expect(alsoHere).toContainText('1 of 1 taken');
    await expectAccessibleAndNarrow(page);
    await page.reload();
    await expect(box(page, long)).toBeVisible();
    await expect(box(page, napkins)).toBeVisible();

    await activate(other.page.getByRole('link', { name: /^All,/ }));
    const flour = `Shared flour ${suffix}`;
    await activate(other.page.getByRole('button', { name: `More actions for ${flour}` }));
    const answers = Promise.all([saved(page), saved(other.page)]);
    // Ben's screen must not learn of the tick before he acts, or his dialog withdraws the action.
    const { promise: acted, resolve: release } = Promise.withResolvers<void>();
    await other.page.route('**/api/menus/*/list', async (route) => {
      await acted;
      await route.continue();
    });
    await box(page, flour).check();
    await activate(other.page.getByRole('dialog').getByRole('button', { name: 'Already at home' }));
    release();
    await answers;
    const lines: Array<{ name: string; status: string }> = await (
      await page.request.get(`/api/menus/${menuId}/list`)
    ).json();
    const taken = lines.find(({ name }) => name === flour)?.status === 'taken';
    await Promise.all(
      [page, other.page].map(async (member) => {
        const atHome = member.getByRole('region', { name: 'Already at home' });
        const tickedFlour = member.getByRole('checkbox', { name: flour, checked: true });
        await expect(tickedFlour).toHaveCount(taken ? 1 : 0);
        const rows = atHome.getByRole('listitem', { includeHidden: true });
        await expect(rows.filter({ hasText: flour })).toHaveCount(taken ? 0 : 1);
      }),
    );
  } finally {
    await other.context.close();
    await page.request.delete(`/api/menus/${menuId}`, {
      data: {},
      headers: { Origin: baseURL ?? '' },
    });
  }
});

test('a tick that cannot be saved is undone and can be retried', async ({ baseURL, page }) => {
  const { menuId, addExtra, suffix } = await plannedMenu(page, baseURL, '02');
  const soap = `Unsaved soap ${suffix}`;
  await addExtra(soap);
  await page.setViewportSize(viewport);
  await openShoppingList(page, menuId);
  const retry = page.getByRole('button', { name: `Try again to save ${soap}` });

  await page.route('**/api/list-items/*', (route) => route.abort());
  await box(page, soap).click();
  const alert = page.getByRole('alert');
  await expect(alert).toHaveText(`${soap} was not saved`);
  await expect(box(page, soap)).not.toBeChecked();
  await expectAccessibleAndNarrow(page);
  await page.unroute('**/api/list-items/*');
  await activate(retry);
  await expect(box(page, soap)).toBeChecked();
  await expect(retry).toBeHidden();

  // Never answered, so the app has to give up by itself.
  await page.route('**/api/list-items/*', () => undefined);
  await box(page, soap).uncheck();
  await expect(alert).toHaveText(`${soap} was not saved`, { timeout: 8_000 });
  await expect(box(page, soap)).toBeChecked();
  await page.unroute('**/api/list-items/*');
  await activate(retry);
  await expect(box(page, soap)).not.toBeChecked();
  await expect(retry).toBeHidden();

  await page.request.delete(`/api/menus/${menuId}`, {
    data: {},
    headers: { Origin: baseURL ?? '' },
  });
});

test('a tick made while the other member was disconnected appears afterwards', async ({
  baseURL,
  browser,
  page,
}) => {
  const { menuId, addExtra, suffix } = await plannedMenu(page, baseURL, '03');
  const salt = `Missed salt ${suffix}`;
  await addExtra(salt);
  await openShoppingList(page, menuId);
  const other = await openAsBen(browser, menuId);
  try {
    await other.context.setOffline(true);
    const answer = saved(page);
    await box(page, salt).check();
    await answer;
    await expect(box(other.page, salt)).not.toBeChecked();

    await other.context.setOffline(false);

    await expect(box(other.page, salt)).toBeChecked();
  } finally {
    await other.context.close();
    await page.request.delete(`/api/menus/${menuId}`, {
      data: {},
      headers: { Origin: baseURL ?? '' },
    });
  }
});

test('a member moves a line to the store of the other one, and it is returned', async ({
  baseURL,
  browser,
  page,
}) => {
  const { create, menuId, addExtra, suffix } = await plannedMenu(page, baseURL, '04');
  const here = `Corner shop without the thing ${suffix}`;
  const there = `The large supermarket across the whole town ${suffix}`;
  const hereId = await create('/stores', { name: here });
  const thereId = await create('/stores', { name: there });
  const yeast = `Moved yeast ${suffix}`;
  await addExtra(yeast, hereId);
  await addExtra(`Staying bread ${suffix}`, hereId);
  await addExtra(`Waiting coffee ${suffix}`, thereId);
  await page.setViewportSize(viewport);
  await openShoppingList(page, menuId);
  const other = await openAsBen(browser, menuId);
  const moveTo = async (member: Page, target: string): Promise<void> => {
    await activate(member.getByRole('button', { name: `More actions for ${yeast}` }));
    const dialog = member.getByRole('dialog');
    await activate(dialog.getByRole('button', { name: 'Move to another store' }));
    await expect(dialog.getByRole('button', { name: target })).toBeVisible();
    await expectAccessibleAndNarrow(member);
    await activate(dialog.getByRole('button', { name: target }));
    await expect(dialog).toBeHidden();
  };
  try {
    await activate(other.page.getByRole('link', { name: there }));
    await expect(box(other.page, yeast)).toBeHidden();
    await activate(page.getByRole('link', { name: here }));

    await moveTo(page, there);

    await expect(box(page, yeast)).toBeHidden();
    await expect(page.getByRole('region', { name: here })).toContainText('0 of 1 taken');
    const destination = other.page.getByRole('region', { name: there });
    await expect(box(other.page, yeast)).toBeVisible();
    await expect(destination).toContainText(`Moved from ${here}`);
    await expect(destination).toContainText('0 of 2 taken');
    await expectAccessibleAndNarrow(other.page);

    await moveTo(other.page, `${here} (usual)`);

    await expect(box(other.page, yeast)).toBeHidden();
    await expect(box(page, yeast)).toBeVisible();
    await expect(page.getByRole('region', { name: here })).toContainText('0 of 2 taken');
    await expect(page.getByText(`Moved from ${here}`)).toBeHidden();
  } finally {
    await other.context.close();
    await page.request.delete(`/api/menus/${menuId}`, {
      data: {},
      headers: { Origin: baseURL ?? '' },
    });
  }
});
