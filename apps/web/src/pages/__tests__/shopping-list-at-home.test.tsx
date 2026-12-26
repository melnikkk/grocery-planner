import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { listServer, saveStatus, serveList, settle } from '@/test-support/list-server';
import {
  atHomeFold,
  oneOffLine,
  menu,
  productLine,
  openShoppingList,
  unfoldAtHome,
} from '@/test-support/shopping-list';

const eggs = productLine(1, 'Eggs', { pcs: 3 });
const milk = productLine(2, 'Milk', { ml: 750 }, { status: 'at_home' });
const butter = productLine(3, 'Butter', { g: 200 }, { status: 'at_home' });
const soap = oneOffLine(4, 'Soap');

beforeEach(() => {
  serveList([butter, eggs, milk, soap]);
});

const checkLink = () => screen.queryByRole('link', { name: 'Check what’s at home' });

describe('the link to check what is at home', () => {
  it('keeps the filter, also when that hides every line to check', async () => {
    const { router } = await openShoppingList();
    expect(checkLink()?.getAttribute('href')).toBe(`/shopping/${menu.id}/at-home`);

    await act(() => router.navigate(`/shopping/${menu.id}?group=any`));

    expect(checkLink()?.getAttribute('href')).toBe(`/shopping/${menu.id}/at-home?group=any`);
  });

  it.each([
    ['a line is taken', [eggs, { ...soap, status: 'taken' as const }]],
    ['there are only extras', [soap]],
    ['the list is empty', []],
  ])('is not there when %s', async (_case, lines) => {
    listServer.lines = lines;

    await openShoppingList();

    expect(checkLink()).toBeNull();
  });

  it('goes when the first line is taken, whatever the filter', async () => {
    listServer.answerWrite = saveStatus;
    const { router } = await openShoppingList();
    await act(() => router.navigate(`/shopping/${menu.id}?group=any`));

    fireEvent.click(screen.getByRole('checkbox', { name: /^Soap/ }));
    await settle();

    expect(checkLink()).toBeNull();
  });
});

const putBack = async (name: string): Promise<void> => {
  const button = screen.getByRole('button', { name: `Put back ${name}` });
  button.focus();
  fireEvent.click(button);
  await settle();
};

describe('the folded section of the lines at home', () => {
  it('names its lines, and opens to show them', async () => {
    await openShoppingList();
    expect(screen.getByRole('heading', { name: /^Already at home/ })).toBeTruthy();
    expect(atHomeFold().getAttribute('aria-expanded')).toBe('false');
    expect(atHomeFold().textContent).toBe('Already at homeButter, Milk');
    expect(screen.queryByRole('button', { name: 'Put back Milk' })).toBeNull();

    unfoldAtHome();

    expect(atHomeFold().getAttribute('aria-expanded')).toBe('true');
    expect(atHomeFold().textContent).toBe('Already at home');
    expect(screen.getByRole('button', { name: 'Put back Milk' })).toBeTruthy();
  });

  it('keeps the focus on the list when lines are put back, also the last one', async () => {
    listServer.answerWrite = saveStatus;
    await openShoppingList();
    const list = screen.getByRole('textbox', { name: 'Add to the list' }).closest('[tabindex]');
    unfoldAtHome();

    await putBack('Milk');
    expect(document.activeElement).toBe(list);
    await putBack('Butter');
    expect(document.activeElement).toBe(list);

    expect(screen.queryByRole('button', { name: /^Already at home/ })).toBeNull();
  });

  it('is open while putting a line back has failed', async () => {
    const { router } = await openShoppingList();
    unfoldAtHome();
    fireEvent.click(screen.getByRole('button', { name: 'Put back Milk' }));
    await settle();

    await act(() => router.navigate(`/menus/${menu.id}`));
    await act(() => router.navigate(`/shopping/${menu.id}`));
    await settle();

    expect(atHomeFold().getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('alert').textContent).toBe('Milk was not saved');
  });
});
