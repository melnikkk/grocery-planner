import type { Locator, Page } from '@playwright/test';

const openConnected = async (page: Page, path: string): Promise<void> => {
  const connected = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/events',
  );
  await page.goto(path);
  await connected;
};

export const openHousehold = (page: Page): Promise<void> => openConnected(page, '/household');

export const openRestrictions = (page: Page): Promise<void> =>
  openConnected(page, '/household/restrictions');

export const openStores = (page: Page): Promise<void> => openConnected(page, '/products/stores');

export const openRecipes = (page: Page): Promise<void> => openConnected(page, '/recipes');

export const openMenus = (page: Page): Promise<void> => openConnected(page, '/menus');

export const openShoppingList = (page: Page, menuId: string): Promise<void> =>
  openConnected(page, `/shopping/${menuId}`);

export const openProducts = (page: Page): Promise<void> => openConnected(page, '/products');

// Tests that run at the same time share a household, so a row can appear above a button
// just before a click and move it away. The keyboard does not depend on the position.
export const activate = (control: Locator): Promise<void> => control.press('Enter');

// For fields whose value React controls. fill() sets the value and sends the input event from one
// script, and WebKit lets React finish a waiting render in between, which puts the old text back.
// Key presses do not do this.
export const typeText = async (field: Locator, text: string): Promise<void> => {
  await field.selectText();
  await field.press('Backspace');
  await field.pressSequentially(text);
};
