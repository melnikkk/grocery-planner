import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectNoAccessibilityViolations } from '../support/accessibility';
import { activate, openProducts, openShoppingList, typeText } from '../support/pages';

const viewport = { width: 360, height: 740 };

// Both browsers share a household, so each test of each one plans its own day.
const years: Record<string, number> = { 'chromium-pixel': 2055, 'webkit-iphone': 2056 };

const collections = ['menus', 'recipes', 'products', 'stores'] as const;

type Collection = (typeof collections)[number];

interface Named {
  id: string;
  name: string;
}

const household = (page: Page, baseURL: string | undefined) => {
  const headers = { Origin: baseURL ?? '' };
  const made: Array<{ collection: Collection; id: string }> = [];
  const savedByTheApp = new Set<string>();

  const post = async (path: string, data: object): Promise<string> => {
    const response = await page.request.post(`/api${path}`, { data, headers });
    expect(response.status()).toBe(201);
    const { id }: { id: string } = await response.json();
    return id;
  };
  const create = async (collection: Collection, data: object): Promise<string> => {
    const id = await post(`/${collection}`, data);
    made.push({ collection, id });
    return id;
  };
  const remove = async (path: string): Promise<void> => {
    const response = await page.request.delete(`/api${path}`, { data: {}, headers });
    expect(response.ok()).toBe(true);
  };
  const products = async (): Promise<Array<Named>> =>
    (await page.request.get('/api/products')).json();

  return {
    create,
    post,
    remove,
    products,
    product: (name: string, data: object = {}) =>
      create('products', {
        name,
        unit: 'g',
        storeId: null,
        buyFresh: false,
        buyOften: false,
        pack: null,
        brandNote: null,
        ...data,
      }),
    menu: (month: string) => {
      const { name } = test.info().project;
      const year = years[name];
      if (year === undefined) {
        throw new Error(`No year for the project ${name}`);
      }
      const day = `${year}-${month}-01`;
      return create('menus', { startDate: day, endDate: day });
    },
    removeLater: (productName: string) => {
      savedByTheApp.add(productName);
    },
    cleanUp: async (): Promise<void> => {
      for (const { id, name } of await products()) {
        if (savedByTheApp.has(name)) {
          made.push({ collection: 'products', id });
        }
      }
      for (const collection of collections) {
        for (const entry of made.filter((one) => one.collection === collection)) {
          await remove(`/${collection}/${entry.id}`);
        }
      }
    },
  };
};

type Household = ReturnType<typeof household>;

const field = (page: Page): Locator => page.getByRole('textbox', { name: 'Add to the list' });

const suggestions = (page: Page): Locator => page.getByRole('group', { name: 'Suggestions' });

const announced = (page: Page, text: string): Locator =>
  page.getByRole('status').filter({ hasText: text });

// The pause between the two lines of a suggestion is spoken with or without a space before it.
const offeredProduct = (page: Page, name: string, details: string): Locator =>
  suggestions(page).getByRole('button', { name: new RegExp(`^${name} ?, ${details}$`) });

const linesOf = (page: Page, name: string): Locator =>
  page.getByRole('listitem').filter({ hasText: name });

const expectNarrow = async (page: Page): Promise<void> => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    viewport.width,
  );
};

const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error('The element is not shown');
  }
  return { ...box, bottom: box.y + box.height };
};

const butterFromADish = async (made: Household, month: string) => {
  const butter = `Spread butter ${month} ${test.info().project.name}`;
  const productId = await made.product(butter);
  const recipeId = await made.create('recipes', {
    name: `Buttered toast ${month} ${test.info().project.name}`,
    portions: 1,
    sourceUrl: null,
    note: null,
    ingredients: [{ productId, quantity: { amount: 20, unit: 'g' } }],
  });
  const menuId = await made.menu(month);
  const dishId = await made.post(`/menus/${menuId}/dishes`, { recipeId });
  return { butter, menuId, dishId };
};

const addMore = async (page: Page, product: string, amount: string): Promise<Locator> => {
  await typeText(field(page), product);
  await suggestions(page)
    .getByRole('button', { name: new RegExp(`${product}.*On the list`) })
    .tap();
  const dialog = page.getByRole('dialog', { name: `Add more ${product}` });
  await dialog.getByLabel('Amount').fill(amount);
  return dialog;
};

test('a product is added in one tap under its store', async ({ baseURL, page }) => {
  const made = household(page, baseURL);
  const suffix = test.info().project.name;
  try {
    const store = `Roastery ${suffix}`;
    const storeId = await made.create('stores', { name: store });
    const coffee = `Dark ${suffix} coffee beans`;
    await made.product(coffee, {
      storeId,
      pack: { amount: 250, unit: 'g' },
      brandNote: 'Green bag',
    });
    const menuId = await made.menu('01');
    await page.setViewportSize(viewport);
    await openShoppingList(page, menuId);

    await typeText(field(page), `${suffix} COFF`.toUpperCase());
    await offeredProduct(page, coffee, `${store}, 250 g pack`).tap();

    const line = page.getByRole('region', { name: store }).getByRole('listitem');
    await expect(line).toContainText(coffee);
    await expect(line).toContainText('Green bag');
    await expect(line).not.toContainText('Extra');
    await expect(announced(page, coffee)).toHaveText(`${coffee} was added to ${store}`);
    await expect(field(page)).toHaveValue('');
    await expect(field(page)).toBeFocused();
    await expect(suggestions(page)).toBeHidden();

    await typeText(field(page), coffee);
    await expect(offeredProduct(page, coffee, `${store}, 250 g pack, On the list`)).toBeVisible();
    await expect(suggestions(page).getByRole('button', { name: /just once/ })).toBeHidden();
  } finally {
    await made.cleanUp();
  }
});

test('an extra joins the line of the menu and stays when the dish goes', async ({
  baseURL,
  page,
}) => {
  const made = household(page, baseURL);
  try {
    const { butter, menuId, dishId } = await butterFromADish(made, '02');
    await page.setViewportSize(viewport);
    await openShoppingList(page, menuId);
    await expect(linesOf(page, butter)).toContainText('20 g');

    const dialog = await addMore(page, butter, '250');
    await expect(dialog).toContainText('On the list: 20 g for the menu');
    await expect(dialog).toContainText(`${butter} 270 g`);
    await expect(dialog).toContainText('20 g menu + 250 g extra');
    await activate(dialog.getByRole('button', { name: 'Add', exact: true }));
    await expect(dialog).toBeHidden();

    const line = linesOf(page, butter);
    await expect(line).toHaveCount(1);
    await expect(line).toContainText('270 g');
    await expect(line).toContainText('20 g menu + 250 g extra');
    await expect(field(page)).toHaveValue('');

    await made.remove(`/menus/${menuId}/dishes/${dishId}`);

    await expect(line).not.toContainText('menu');
    await expect(line).toContainText('250 g');
    await expect(line).not.toContainText('No longer needed');
    await expect(line).toHaveCount(1);
  } finally {
    await made.cleanUp();
  }
});

test('more of a taken product appears as a new line', async ({ baseURL, page }) => {
  const made = household(page, baseURL);
  try {
    const { butter, menuId } = await butterFromADish(made, '03');
    await page.setViewportSize(viewport);
    await openShoppingList(page, menuId);
    const taken = page.getByRole('checkbox', { name: butter, checked: true });
    await page.getByRole('checkbox', { name: butter }).check();
    await expect(taken).toHaveCount(1);

    const dialog = await addMore(page, butter, '250');
    await expect(dialog).toContainText('On the list: 20 g for the menu, taken');
    await expect(dialog).toContainText('Only what is missing is added, as a new line.');
    await activate(dialog.getByRole('button', { name: 'Add', exact: true }));
    await expect(dialog).toBeHidden();

    const lines = linesOf(page, butter);
    await expect(lines).toHaveCount(2);
    const open = lines.filter({ has: page.getByRole('checkbox', { checked: false }) });
    await expect(open).toContainText('250 g');
    await expect(open).not.toContainText('270 g');
    const bought = lines.filter({ has: page.getByRole('checkbox', { checked: true }) });
    await expect(bought).toContainText('20 g');
  } finally {
    await made.cleanUp();
  }
});

test('a new name is added just once or saved to Products', async ({ baseURL, page }) => {
  const made = household(page, baseURL);
  const suffix = test.info().project.name;
  try {
    const store = `Stationer ${suffix}`;
    await made.create('stores', { name: store });
    const napkins = `Paper napkins ${suffix}`;
    const candles = `Tea candles ${suffix}`;
    made.removeLater(napkins);
    made.removeLater(candles);
    const menuId = await made.menu('04');
    await page.setViewportSize(viewport);
    await openShoppingList(page, menuId);
    const savedNames = async (): Promise<Array<string>> =>
      (await made.products()).map(({ name }) => name);
    const group = page.getByRole('region', { name: store });

    await typeText(field(page), napkins);
    await page.getByRole('group', { name: 'Buy at' }).getByText(store).click();
    await field(page).press('Enter');
    await expect(group).toContainText(napkins);
    await expect(field(page)).toHaveValue('');
    await expect(field(page)).toBeFocused();
    expect(await savedNames()).not.toContain(napkins);

    await page.getByRole('checkbox', { name: napkins }).check();
    await activate(page.getByRole('button', { name: `More actions for ${napkins}` }));
    const dialog = page.getByRole('dialog');
    await activate(dialog.getByRole('button', { name: 'Save to Products' }));
    await expect(dialog).toBeHidden();
    await expect(announced(page, napkins)).toHaveText(`${napkins} was saved to Products`);
    await expect(group.getByRole('checkbox', { name: napkins })).toBeChecked();
    expect(await savedNames()).toContain(napkins);

    await typeText(field(page), candles);
    await page.getByRole('group', { name: 'Buy at' }).getByText(store).click();
    await suggestions(page)
      .getByRole('button', { name: `Add “${candles}” and save to Products` })
      .tap();
    await expect(group).toContainText(candles);
    await expect(field(page)).toHaveValue('');
    await expect(field(page)).toBeFocused();

    await openProducts(page);
    await expect(page.getByRole('button', { name: new RegExp(napkins) })).toBeVisible();
    await expect(page.getByRole('button', { name: new RegExp(candles) })).toBeVisible();
  } finally {
    await made.cleanUp();
  }
});

test('suggestions with long names leave room for the list on a phone', async ({
  baseURL,
  page,
}) => {
  const made = household(page, baseURL);
  const suffix = test.info().project.name;
  try {
    const storeId = await made.create('stores', {
      name: `The wholesale market next to the old harbour ${suffix}`,
    });
    const prefix = `Lengthy ${suffix}`;
    const names = [
      `${prefix} Extraordinarilylongunbrokennameofaveryparticularkindofoliveoil`,
      ...['one', 'two', 'three', 'four', 'five', 'six'].map(
        (number) => `${prefix} cold pressed extra virgin olive oil from Andalusia ${number}`,
      ),
    ];
    for (const name of names) {
      await made.product(name, { storeId, pack: { amount: 750, unit: 'g' } });
    }
    const listed = names[1] ?? '';
    const menuId = await made.menu('05');
    await made.post(`/menus/${menuId}/list/items`, {
      name: `Filler ${suffix}`,
      quantity: null,
      group: { kind: 'any' },
    });
    await page.setViewportSize(viewport);
    await openShoppingList(page, menuId);
    await typeText(field(page), listed);
    await suggestions(page)
      .getByRole('button', { name: new RegExp(listed) })
      .tap();
    await expect(linesOf(page, listed)).toHaveCount(1);

    await typeText(field(page), prefix);
    const offered = suggestions(page).getByRole('button');
    await expect(offered).toHaveCount(names.length + 2);
    const chips = page.getByRole('group', { name: 'Buy at' });
    const top = (await boxOf(suggestions(page))).y;
    expect((await boxOf(chips)).bottom - top).toBeLessThanOrEqual(viewport.height * 0.4 + 1);
    expect((await boxOf(chips)).bottom).toBeLessThanOrEqual((await boxOf(field(page))).y);
    // A trial tap fails when something else lies over the button.
    for (const button of await offered.all()) {
      await button.tap({ trial: true, timeout: 2_000 });
    }
    await expect(field(page)).toBeInViewport({ ratio: 1 });
    const tabs = await boxOf(page.getByRole('navigation', { name: 'Main' }));
    expect((await boxOf(field(page))).bottom).toBeLessThanOrEqual(tabs.y);
    const chipLabels = chips.locator('label');
    for (const target of [...(await offered.all()), ...(await chipLabels.all()), field(page)]) {
      expect((await boxOf(target)).height).toBeGreaterThanOrEqual(44);
    }
    await expectNarrow(page);
    await expectNoAccessibilityViolations(page);

    await suggestions(page)
      .getByRole('button', { name: new RegExp(`${listed}.*On the list`) })
      .tap();
    const dialog = page.getByRole('dialog', { name: `Add more ${listed}` });
    await dialog.getByLabel('Amount').fill('250');
    await expect(dialog.getByLabel('Amount')).toBeInViewport({ ratio: 1 });
    for (const target of [
      dialog.getByLabel('Amount'),
      dialog.getByLabel('Unit'),
      dialog.getByRole('button', { name: 'Cancel' }),
      dialog.getByRole('button', { name: 'Add', exact: true }),
    ]) {
      expect((await boxOf(target)).height).toBeGreaterThanOrEqual(44);
    }
    await expectNarrow(page);
    await expectNoAccessibilityViolations(page);
  } finally {
    await made.cleanUp();
  }
});
