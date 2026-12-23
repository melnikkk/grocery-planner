import { expect, test, type BrowserContext, type Page, type Response } from '@playwright/test';
import { ben, storageStatePath } from '../support/members';

const isLiveConnection = (response: Response): boolean =>
  new URL(response.url()).pathname === '/api/events';

const expectLiveConnection = async (response: Promise<Response>): Promise<void> => {
  const opened = await response;
  expect(opened.status()).toBe(200);
  expect(opened.headers()['content-type']).toContain('text/event-stream');
};

const connect = async (page: Page): Promise<void> => {
  const opened = page.waitForResponse(isLiveConnection);
  await page.goto('/menus');
  await expectLiveConnection(opened);
};

const reconnectAfterOutage = async (context: BrowserContext, page: Page): Promise<void> => {
  await context.setOffline(true);
  const reopened = page.waitForResponse(isLiveConnection);
  await context.setOffline(false);
  await expectLiveConnection(reopened);
};

test('two members of one household both open a live connection and recover from going offline', async ({
  browser,
  context: anaContext,
  page: anaPage,
}) => {
  const benContext = await browser.newContext({ storageState: storageStatePath(ben) });
  try {
    const benPage = await benContext.newPage();
    await Promise.all([connect(anaPage), connect(benPage)]);
    await Promise.all([
      reconnectAfterOutage(anaContext, anaPage),
      reconnectAfterOutage(benContext, benPage),
    ]);
    await expect(anaPage.getByRole('heading', { name: 'Menus' })).toBeVisible();
    await expect(benPage.getByRole('heading', { name: 'Menus' })).toBeVisible();
  } finally {
    await benContext.close();
  }
});
