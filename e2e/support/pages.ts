import type { Page } from '@playwright/test';

const openConnected = async (page: Page, path: string): Promise<void> => {
  const connected = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/events',
  );
  await page.goto(path);
  await connected;
};

export const openHousehold = (page: Page): Promise<void> => openConnected(page, '/household');

export const openProducts = (page: Page): Promise<void> =>
  openConnected(page, '/household/products');
