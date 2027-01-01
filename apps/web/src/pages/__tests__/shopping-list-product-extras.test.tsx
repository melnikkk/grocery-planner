import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ProductLine } from '@grocery-planner/shared';
import { addField, announced, click, pressEnter, typeName } from '@/test-support/add-field';
import { apiError, json } from '@/test-support/api-responses';
import {
  holdWrites,
  listPath,
  listServer,
  save,
  serveList,
  settle,
} from '@/test-support/list-server';
import { product } from '@/test-support/products';
import {
  menu,
  oneOffLine,
  openShoppingList,
  productLine,
  shownGroups,
  unfoldAtHome,
} from '@/test-support/shopping-list';

const grams = (g: number) => ({ g, ml: null, pcs: null, pack: null });
const noAmount = { g: null, ml: null, pcs: null, pack: null };

const butter = product(1, 'Butter');
const menuButter = productLine(1, 'Butter', { g: 20 });
const bothButter: ProductLine = { ...menuButter, extra: grams(250) };
const extraButter: ProductLine = { ...bothButter, need: noAmount, isNeeded: false };

const serveButter = (...lines: Array<ProductLine>): void => {
  serveList(lines);
  listServer.products = [butter];
};

const lineTexts = () => shownGroups().flatMap(([, ...rest]) => rest.flat(1));

const dialog = () => screen.getByRole('dialog');

const dialogButtons = () =>
  within(dialog())
    .getAllByRole('button')
    .map((button) => button.textContent);

const fill = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const amount = () => screen.getByLabelText<HTMLInputElement>('Amount').value;

const addMore = async (): Promise<void> => {
  typeName('butter');
  await pressEnter();
};

const openActions = () => click('More actions for Butter');

describe('a line with an extra', () => {
  it('shows the total and both parts, and no "Extra" label', async () => {
    serveList([bothButter, oneOffLine(2, 'Soap')]);

    await openShoppingList();

    expect(lineTexts()).toEqual([['Butter', '270 g', '20 g menu + 250 g extra'], ['Soap']]);
    expect(screen.queryByText('Extra')).toBeNull();
  });

  it('is not "no longer needed" once the menu drops it', async () => {
    serveList([{ ...extraButter, customQuantity: { amount: 40, unit: 'g' } }]);

    await openShoppingList();

    expect(lineTexts()).toEqual([['Butter', '250 g']]);
  });

  it('keeps the edited amount for the menu part', async () => {
    serveList([{ ...bothButter, customQuantity: { amount: 40, unit: 'g' } }]);

    await openShoppingList();

    expect(lineTexts()).toEqual([
      ['Butter', '290 g', '40 g menu + 250 g extra', 'Edited · the menu needs 20 g'],
    ]);
  });

  it('can be checked at home, also when it only holds an extra', async () => {
    serveList([extraButter]);
    const { router } = await openShoppingList();

    await act(() => router.navigate(`/shopping/${menu.id}/at-home`));

    expect(screen.getByRole('button', { name: 'Have it: Butter' })).toBeTruthy();
  });
});

describe('adding more of a listed product', () => {
  beforeEach(() => {
    serveButter(menuButter);
  });

  it('asks how much, and shows what the line will be', async () => {
    await openShoppingList();

    await addMore();

    expect(screen.getByRole('dialog', { name: 'Add more Butter' })).toBeTruthy();
    expect(screen.getByText('On the list: 20 g for the menu')).toBeTruthy();
    expect([amount(), screen.getByLabelText<HTMLSelectElement>('Unit').value]).toEqual(['', 'g']);
    fill('Amount', '250');
    expect(screen.getByText('Butter 270 g')).toBeTruthy();
    expect(within(dialog()).getByText('20 g menu + 250 g extra')).toBeTruthy();
  });

  it('needs an amount', async () => {
    await openShoppingList();
    await addMore();

    await click('Add');

    expect(screen.getByRole('alert').textContent).toBe('Enter an amount');
    expect(listServer.writes).toEqual([]);
  });

  it('adds it, announces it and empties the field', async () => {
    listServer.answerWrite = () => save(bothButter);
    await openShoppingList();
    addField().focus();
    await addMore();
    fill('Amount', '250');

    await click('Add');

    expect(listServer.writes).toEqual([
      {
        request: `POST ${listPath}/items`,
        body: {
          productId: butter.id,
          quantity: { amount: 250, unit: 'g' },
          group: { kind: 'any' },
        },
      },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(lineTexts()).toEqual([['Butter', '270 g', '20 g menu + 250 g extra']]);
    expect(announced()).toBe('Butter was added to Store A');
    expect(addField().value).toBe('');
    expect(document.activeElement).toBe(addField());
  });

  it('opens from the suggestion too, and Cancel keeps the text', async () => {
    await openShoppingList();
    addField().focus();
    typeName('but');
    await click(/^Butter, ?Store A, On the list$/);

    await click('Cancel');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(addField().value).toBe('but');
    expect(document.activeElement).toBe(addField());
    expect(listServer.writes).toEqual([]);
  });

  it('says that only the missing amount is added when every line is taken', async () => {
    serveButter({ ...menuButter, status: 'taken' });
    listServer.answerWrite = () => save({ ...extraButter, id: oneOffLine(5, '').id });
    await openShoppingList();
    await addMore();

    expect(screen.getByText('On the list: 20 g for the menu, taken')).toBeTruthy();
    expect(screen.getByText('Only what is missing is added, as a new line.')).toBeTruthy();
    fill('Amount', '250');
    expect(within(dialog()).queryByText('Butter 270 g')).toBeNull();
    await click('Add');

    expect(announced()).toBe('Butter was added to Store A');
  });

  it('says when what is taken or at home covers it', async () => {
    const atHome: ProductLine = { ...menuButter, status: 'at_home' };
    serveButter(atHome);
    listServer.answerWrite = () => save({ ...atHome, extra: grams(5) });
    await openShoppingList();
    await addMore();
    fill('Amount', '5');

    await click('Add');

    expect(announced()).toBe('Butter: what is already taken or at home covers it');
  });

  it('cannot be sent twice', async () => {
    const held = holdWrites();
    await openShoppingList();
    await addMore();
    fill('Amount', '250');

    await click('Add');
    await click('Add');

    expect(held).toHaveLength(1);
    await act(async () => held[0]?.answer(save(bothButter)));
    await settle();
  });

  it.each([
    ['PRODUCT_NOT_FOUND', 404, 'Not saved. This product was deleted.'],
    ['INTERNAL_ERROR', 500, 'Not saved. Check your connection and try again.'],
  ])('stays and explains %s', async (code, status, message) => {
    listServer.answerWrite = () => apiError(status, code);
    await openShoppingList();
    await addMore();
    fill('Amount', '250');

    await click('Add');

    expect(screen.getByRole('alert').textContent).toBe(message);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(amount()).toBe('250');
  });
});

describe('the actions of a line with an extra', () => {
  it('are those of a menu line without one', async () => {
    serveButter(menuButter);
    await openShoppingList();

    await openActions();

    expect(dialogButtons()).toEqual([
      'Already at home',
      'Change amount',
      'Move to another store',
      'Cancel',
    ]);
  });

  it('change both parts apart', async () => {
    serveButter(bothButter);
    await openShoppingList();

    await openActions();

    expect(dialogButtons()).toEqual([
      'Already at home',
      'Change menu amount',
      'Change extra amount',
      'Remove the extra',
      'Mark as “buy often”',
      'Move to another store',
      'Cancel',
    ]);
  });

  it('of the extra alone can change or delete it', async () => {
    serveButter(extraButter);
    await openShoppingList();

    await openActions();

    expect(dialogButtons()).toEqual([
      'Already at home',
      'Change amount',
      'Mark as “buy often”',
      'Move to another store',
      'Delete',
      'Cancel',
    ]);
  });

  it('saves another extra amount', async () => {
    serveButter(bothButter);
    listServer.answerWrite = () => save({ ...bothButter, extra: grams(100) });
    await openShoppingList();
    await openActions();
    await click('Change extra amount');
    expect(screen.getByRole('dialog', { name: 'Extra amount of Butter' })).toBeTruthy();
    expect(amount()).toBe('250');
    fill('Amount', '100');

    await click('Save');

    expect(listServer.writes).toEqual([
      {
        request: `PATCH /api/list-items/${bothButter.id}`,
        body: { extra: { quantity: { amount: 100, unit: 'g' } } },
      },
    ]);
    expect(lineTexts()).toEqual([['Butter', '120 g', '20 g menu + 100 g extra']]);
    expect(announced()).toBe('The extra amount of Butter was saved');
  });

  it('can empty the extra amount', async () => {
    serveButter(extraButter);
    listServer.answerWrite = () => save({ ...extraButter, extra: noAmount });
    await openShoppingList();
    await openActions();
    await click('Change amount');
    fill('Amount', '');

    await click('Save');

    expect(listServer.writes[0]?.body).toEqual({ extra: { quantity: null } });
    expect(lineTexts()).toEqual([['Butter']]);
    expect(announced()).toBe('The amount of Butter was saved');
  });

  it('starts empty for an extra in two units', async () => {
    serveButter({ ...bothButter, extra: { g: 250, ml: null, pcs: 1, pack: null } });
    await openShoppingList();
    await openActions();

    await click('Change extra amount');

    expect(amount()).toBe('');
  });

  it('removes the extra and keeps the menu part', async () => {
    serveButter(bothButter);
    listServer.answerWrite = () => save(menuButter);
    await openShoppingList();
    await openActions();

    await click('Remove the extra');

    expect(listServer.writes[0]?.body).toEqual({ extra: null });
    expect(lineTexts()).toEqual([['Butter', '20 g']]);
    expect(announced()).toBe('The extra of Butter was removed');
  });

  it('deletes a line that only holds the extra', async () => {
    serveButter(extraButter);
    listServer.answerWrite = () => {
      listServer.lines = [];
      return json(200, null);
    };
    await openShoppingList();
    await openActions();

    await click('Delete');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(lineTexts()).toEqual([]);
    expect(announced()).toBe('Butter was deleted');
  });

  it.each([
    ['NO_EXTRA', 'Not saved. The extra was already removed.'],
    ['LINE_NOT_OPEN', 'Not saved. Untick or put back this line first.'],
  ])('explains %s when removing', async (code, message) => {
    serveButter(bothButter);
    listServer.answerWrite = () => apiError(409, code);
    await openShoppingList();
    await openActions();

    await click('Remove the extra');

    expect(within(dialog()).getByRole('alert').textContent).toBe(message);
  });

  it('explains a failed change of the extra', async () => {
    serveButter(bothButter);
    await openShoppingList();
    await openActions();
    await click('Change extra amount');

    await click('Save');

    expect(within(dialog()).getByRole('alert').textContent).toContain('Not saved');
  });

  it('are only the mark and Move for a line at home', async () => {
    serveButter({ ...bothButter, status: 'at_home' });
    await openShoppingList();
    unfoldAtHome();

    await openActions();

    expect(dialogButtons()).toEqual(['Mark as “buy often”', 'Move to another store', 'Cancel']);
  });
});

const saveSoap = async (): Promise<void> => {
  await openShoppingList();
  await click('More actions for Soap');
  await click('Save to Products');
};

describe('saving a one-off item to Products', () => {
  const soap = oneOffLine(3, 'Soap', { quantity: { amount: 2, unit: 'pcs' } });
  const soapLine = productLine(
    3,
    'Soap',
    {},
    { id: soap.id, isNeeded: false, extra: { g: null, ml: null, pcs: 2, pack: null } },
  );

  beforeEach(() => {
    serveList([soap]);
  });

  it('is the first action, and announces the save', async () => {
    listServer.answerWrite = () => save(soapLine);
    await openShoppingList();
    await click('More actions for Soap');
    expect(dialogButtons()[0]).toBe('Save to Products');

    await click('Save to Products');

    expect(listServer.writes).toEqual([
      { request: `POST /api/list-items/${soap.id}/product`, body: { buyOften: false } },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(announced()).toBe('Soap was saved to Products');
  });

  it('says when the item was joined with the line of the product', async () => {
    const listed = productLine(
      4,
      'Soap',
      { pcs: 1 },
      { extra: { g: null, ml: null, pcs: 2, pack: null } },
    );
    listServer.lines = [soap, { ...listed, extra: null }];
    listServer.answerWrite = () => {
      listServer.lines = [listed];
      return json(200, listed);
    };
    await openShoppingList();
    fireEvent.click(
      screen
        .getAllByRole('button', { name: 'More actions for Soap' })
        .find((button) => button.closest('li')?.textContent?.includes('2 pcs'))!,
    );

    await click('Save to Products');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(announced()).toBe('Soap was saved to Products and joined with its line');
  });

  it.each([
    ['NOT_FOUND', 404, 'Not saved. This was deleted.'],
    ['INTERNAL_ERROR', 500, 'Not saved. Check your connection and try again.'],
  ])('stays and explains %s', async (code, status, message) => {
    listServer.answerWrite = () => apiError(status, code);

    await saveSoap();

    expect(within(dialog()).getByRole('alert').textContent).toBe(message);
  });

  it('cannot be sent twice', async () => {
    const held = holdWrites();

    await saveSoap();
    await click('Save to Products');

    expect(held).toHaveLength(1);
    await act(async () => held[0]?.answer(save(soapLine)));
    await settle();
  });
});
