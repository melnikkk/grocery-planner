import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Eater } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { apiError, json } from '@/test-support/api-responses';
import { listServer, saveStatus, serveList, settle } from '@/test-support/list-server';
import { click, openMenu, receive } from '@/test-support/menu-pages';
import {
  christmas,
  menuServer,
  pizza,
  pizzaDish,
  serveMenus,
  soupDish,
} from '@/test-support/menu-server';
import { product } from '@/test-support/products';
import { receiveEvent } from '@/test-support/receive-event';
import { eater, restrictionTo } from '@/test-support/restrictions';
import { oneOffLine, openShoppingList, productLine } from '@/test-support/shopping-list';

const peanutsInPizza = { id: pizza.productIds[1] ?? '', name: 'Peanuts' };
const anaIsAllergic = eater(1, 'Ana', [restrictionTo(peanutsInPizza, 'allergy')]);
const miaDislikes = eater(2, 'Mia', [restrictionTo(peanutsInPizza, 'dislike')]);

const servePeople = (eaters: Array<Eater>): void => {
  menuServer.answerPeople = () => json(200, eaters);
};

describe('food warnings in a menu', () => {
  beforeEach(serveMenus);

  it('stay on the dish with the restricted product only', async () => {
    servePeople([miaDislikes, anaIsAllergic]);
    await openMenu();

    expect(screen.getByRole('button', { name: /^Pizza/ }).textContent).toBe(
      'Pizza4 portions, Ana: allergy to Peanuts, Mia: dislikes Peanuts',
    );
    expect(screen.getByRole('button', { name: /^Soup/ }).textContent).toBe('Soup1 portion');
  });

  it('stay on a dish whose recipe was deleted', async () => {
    servePeople([anaIsAllergic]);
    await openMenu({
      ...christmas,
      dishes: [{ ...pizzaDish, recipe: { ...pizzaDish.recipe, deleted: true } }],
    });

    expect(screen.getByText('Ana: allergy to Peanuts')).toBeTruthy();
  });

  it('tell an allergy from a dislike by more than colour', async () => {
    servePeople([anaIsAllergic, miaDislikes]);
    await openMenu();

    const iconOf = (text: string) => screen.getByText(text).parentElement?.querySelector('svg');
    const allergy = iconOf('Ana: allergy to Peanuts');
    const dislike = iconOf('Mia: dislikes Peanuts');
    expect(allergy).toBeTruthy();
    expect(dislike).toBeTruthy();
    expect(allergy?.innerHTML).not.toBe(dislike?.innerHTML);
  });

  it('are shown before a recipe is added, and do not block adding it', async () => {
    servePeople([anaIsAllergic]);
    menuServer.answerWrite = () => json(201, pizzaDish);
    await openMenu({ ...christmas, dishes: [soupDish] });

    click('Add dish');
    const dialog = within(screen.getByRole('dialog', { name: 'Add a dish' }));
    expect(dialog.getByRole('button', { name: 'Soup' })).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: /^Pizza ?, ?Ana: allergy to Peanuts$/ }));
    await settle();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(menuServer.writes).toHaveLength(1);
  });

  it('follow a change of the restrictions', async () => {
    servePeople([anaIsAllergic]);
    await openMenu();

    servePeople([miaDislikes]);
    await receive({ topic: 'restrictions' });

    expect(screen.queryByText('Ana: allergy to Peanuts')).toBeNull();
    expect(screen.getByText('Mia: dislikes Peanuts')).toBeTruthy();
  });

  it('say when they could not be loaded, without blocking the menu', async () => {
    const client = createQueryClient();
    client.setDefaultOptions({ queries: { retry: false } });
    menuServer.answerPeople = () => apiError(500, 'INTERNAL_ERROR');
    await openMenu(christmas, client);

    expect(screen.getByRole('alert').textContent).toContain(
      'Could not load the allergies and dislikes.',
    );
    expect(screen.getByRole('button', { name: /^Pizza/ })).toBeTruthy();

    servePeople([anaIsAllergic]);
    click('Try again');
    expect(await screen.findByText('Ana: allergy to Peanuts')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('food warnings on a shopping list', () => {
  const peanuts = product(1, 'Peanuts');
  const ana = eater(1, 'Ana', [restrictionTo(peanuts, 'allergy')]);

  it('are on the line of the product and not on a one-off item with its name', async () => {
    serveList([
      productLine(1, 'Peanuts', { g: 200 }),
      productLine(2, 'Milk', { ml: 500 }),
      oneOffLine(3, 'Peanuts'),
    ]);
    listServer.eaters = [ana];
    await openShoppingList();

    const warned = screen
      .getAllByRole('listitem')
      .filter((item) => item.textContent.includes('Ana: allergy to Peanuts'));
    expect(warned).toHaveLength(1);
    expect(warned[0]?.textContent).toContain('200 g');
  });

  it('do not block ticking, and stay on the taken line', async () => {
    serveList([productLine(1, 'Peanuts', { g: 200 })]);
    listServer.eaters = [ana];
    listServer.answerWrite = saveStatus;
    await openShoppingList();

    fireEvent.click(screen.getByRole('checkbox', { name: /^Peanuts/ }));
    await settle();

    expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(true);
    expect(screen.getByText('Ana: allergy to Peanuts')).toBeTruthy();
  });

  it('follow a change of the restrictions', async () => {
    serveList([productLine(1, 'Peanuts', { g: 200 })]);
    const { client } = await openShoppingList();
    expect(screen.queryByText('Ana: allergy to Peanuts')).toBeNull();

    listServer.eaters = [ana];
    await receiveEvent(client, { topic: 'restrictions' });

    expect(await screen.findByText('Ana: allergy to Peanuts')).toBeTruthy();
  });
});
