import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Menu } from '@grocery-planner/shared';
import { apiError, json } from '@/test-support/api-responses';
import { settle } from '@/test-support/list-server';
import { click, openMenu, refresh, renderAt } from '@/test-support/menu-pages';
import {
  christmas,
  menuServer,
  pizzaDish,
  serveMenus,
  soupDish,
  withDishes,
} from '@/test-support/menu-server';

const copyPath = `/menus/${christmas.id}/copy`;

const february: Menu = {
  ...christmas,
  id: '66666666-6666-4666-8666-666666666666',
  startDate: '2027-02-01',
  endDate: '2027-02-11',
};

const deleted = (dish: typeof pizzaDish) => ({
  ...dish,
  recipe: { ...dish.recipe, deleted: true },
});

const startDate = () => screen.getByLabelText<HTMLInputElement>('New start date');

const choose = (value: string): void => {
  fireEvent.change(startDate(), { target: { value } });
};

beforeEach(() => {
  serveMenus();
  menuServer.menus = [christmas];
});

describe('copying a menu', () => {
  it('opens from the actions, asks only for a start date and leads to the copy', async () => {
    const router = await openMenu();
    click(/^More actions for/);
    fireEvent.click(screen.getByRole('link', { name: 'Copy menu' }));
    expect(await screen.findByRole('heading', { name: 'Copy menu' })).toBeTruthy();
    expect(screen.getByText(/same length and dishes as 24 Dec 2026 – 3 Jan 2027/)).toBeTruthy();
    expect(startDate().value).toBe('');
    expect(screen.queryByRole('status')).toBeNull();
    menuServer.answerWrite = () => {
      menuServer.menus = [february, christmas];
      return json(201, february);
    };
    choose('2027-02-01');

    click('Copy');

    expect(await screen.findByRole('heading', { name: '1 Feb 2027 – 11 Feb 2027' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/menus/${february.id}`);
    expect(router.state.historyAction).toBe('REPLACE');
    expect(menuServer.writes).toEqual([
      { request: `POST /api${copyPath}`, body: { startDate: '2027-02-01' } },
    ]);
  });

  it('names each dish that is left out once', async () => {
    withDishes([deleted(pizzaDish), soupDish, { ...deleted(pizzaDish), id: soupDish.recipe.id }]);

    await renderAt(copyPath);

    expect(screen.getByRole('status').textContent).toBe(
      'Left out, because the recipe was deleted: Pizza.',
    );
  });

  it('says so too when a recipe is deleted while the form is open', async () => {
    await renderAt(copyPath);
    choose('2027-02-01');

    withDishes([pizzaDish, deleted(soupDish)]);
    await refresh();

    expect(screen.getByRole('status').textContent).toContain('Soup');
    expect(startDate().value).toBe('2027-02-01');
  });

  it('asks for a date instead of sending none', async () => {
    await renderAt(copyPath);

    click('Copy');

    expect((await screen.findByRole('alert')).textContent).toBe('Enter a date');
    expect(menuServer.writes).toEqual([]);
  });

  it('keeps the date when copying fails', async () => {
    await renderAt(copyPath);
    choose('2027-02-01');

    click('Copy');

    expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
    expect(startDate().value).toBe('2027-02-01');
  });

  it('says that the menu was deleted, and keeps the date', async () => {
    await renderAt(copyPath);
    choose('2027-02-01');
    menuServer.answerWrite = () => {
      menuServer.menus = [];
      return apiError(404, 'NOT_FOUND');
    };

    click('Copy');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Not saved. This menu was deleted.',
    );
    await settle();
    expect(startDate().value).toBe('2027-02-01');
  });

  it('returns to the menu on cancel', async () => {
    const router = await renderAt(copyPath);

    click('Cancel');

    expect(await screen.findByRole('link', { name: 'Back to menus' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/menus/${christmas.id}`);
  });

  it('says when the menu does not exist', async () => {
    menuServer.menus = [];

    await renderAt(copyPath);

    expect((await screen.findByRole('alert')).textContent).toBe('This menu does not exist.');
    expect(screen.getByRole('heading', { name: 'Menu not found' })).toBeTruthy();
  });
});
