import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ListedStore, Product } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { SessionContext } from '@/auth/session-context';
import { apiError, json } from '@/test-support/api-responses';
import { session } from '@/test-support/session';
import { ProductsPage } from '../products-page';

const aldi: ListedStore = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Aldi',
  productCount: 1,
};
const flour: Product = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Pizza flour',
  unit: 'g',
  storeId: aldi.id,
  buyFresh: false,
  buyOften: false,
  pack: { amount: 1.5, unit: 'kg' },
  brandNote: 'Caputo, blue pack',
};
const tomatoes: Product = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'Tomatoes',
  unit: 'g',
  storeId: null,
  buyFresh: true,
  buyOften: false,
  pack: null,
  brandNote: null,
};

let stores: Array<ListedStore> = [];
let products: Array<Product> = [];
let writes: Array<{ request: string; body: unknown }> = [];
let answerWrite: () => Response;

beforeEach(() => {
  stores = [aldi];
  products = [flour, tomatoes];
  writes = [];
  answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method === 'GET') {
      return json(200, path === '/api/stores' ? stores : products);
    }
    const text = await new Response(init.body).text();
    writes.push({
      request: `${init.method} ${path}`,
      body: text === '' ? undefined : JSON.parse(text),
    });
    return answerWrite();
  });
});

const renderPage = async (path = '/products'): Promise<void> => {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <SessionContext value={session}>
        <MemoryRouter initialEntries={[path]}>
          <ProductsPage />
        </MemoryRouter>
      </SessionContext>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { name: 'Products' });
  await waitFor(() => expect(screen.queryByText(/^Loading/)).toBeNull());
};

const openDialog = (button: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name: button }));
  return within(screen.getByRole('dialog'));
};

const openProduct = (name: string) => openDialog(new RegExp(`^${name}`));

const openDeletion = (name: string) => {
  fireEvent.click(openProduct(name).getByRole('button', { name: 'Delete product' }));
  return within(screen.getByRole('alertdialog'));
};

type OpenedDialog = ReturnType<typeof openDialog>;

const fill = (dialog: OpenedDialog, label: string, value: string): void => {
  fireEvent.change(dialog.getByLabelText(label), { target: { value } });
};

const save = (dialog: OpenedDialog): void => {
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
};

const tick = (name: RegExp): void => {
  fireEvent.click(screen.getByRole('checkbox', { name }));
};

const rows = (): Array<string | null> =>
  screen
    .queryAllByRole('listitem')
    .filter((item) => item.closest('nav') === null)
    .map((item) => item.textContent);

const chip = (name: string): HTMLElement =>
  within(screen.getByRole('navigation', { name: 'Store' })).getByRole('link', { name });

const chooseChip = (name: string): void => {
  fireEvent.click(chip(name));
};

describe('products', () => {
  it('shows each product with what is known about it', async () => {
    await renderPage();

    expect(rows()).toEqual([
      'Pizza flour, g · Aldi · Pack 1.5 kg · Caputo, blue pack',
      'Tomatoes, g · Buy fresh',
    ]);
  });

  it('says which product has no store, unless it is bought fresh', async () => {
    products = [{ ...tomatoes, buyFresh: false }];
    await renderPage();

    expect(rows()).toEqual(['Tomatoes, g · No store']);
  });

  it('says which products are bought often', async () => {
    products = [{ ...tomatoes, buyOften: true }];
    await renderPage();

    expect(rows()).toEqual(['Tomatoes, g · Buy fresh · Buy often']);
  });

  it('says what belongs there when there are none', async () => {
    products = [];
    await renderPage();

    expect(screen.getByText(/No products yet/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add product' })).toBeTruthy();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('finds products by part of the name, whatever the case', async () => {
    await renderPage();
    const search = screen.getByRole('searchbox', { name: 'Search products' });

    fireEvent.change(search, { target: { value: ' FLOU ' } });
    expect(rows()).toHaveLength(1);

    fireEvent.change(search, { target: { value: 'fish' } });
    expect(rows()).toEqual([]);
    expect(screen.getByText('No product matches “fish”.')).toBeTruthy();
  });
});

describe('filtering by store', () => {
  it('offers all and each store, and shows only the chosen one', async () => {
    await renderPage();
    expect(chip('All').getAttribute('aria-current')).toBe('true');

    chooseChip('Aldi');

    expect(chip('Aldi').getAttribute('aria-current')).toBe('true');
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toContain('Pizza flour');

    chooseChip('All');
    expect(rows()).toHaveLength(2);
  });

  it('combines the store with the search and keeps the typed text', async () => {
    await renderPage(`/products?store=${aldi.id}`);
    const search = screen.getByLabelText<HTMLInputElement>('Search products');

    fireEvent.change(search, { target: { value: 'tom' } });
    expect(rows()).toEqual([]);
    expect(screen.getByText('No products here.')).toBeTruthy();

    chooseChip('All');
    expect(search.value).toBe('tom');
    expect(rows()).toHaveLength(1);

    fireEvent.change(search, { target: { value: 'fish' } });
    chooseChip('Aldi');
    expect(screen.getByText('No product matches “fish”.')).toBeTruthy();
    expect(screen.queryByText('No products here.')).toBeNull();
  });

  it('shows the products without a store', async () => {
    await renderPage();

    chooseChip('No store');

    expect(chip('No store').getAttribute('aria-current')).toBe('true');
    expect(rows()).toEqual(['Tomatoes, g · Buy fresh']);
  });

  it('finds nothing for a store that does not exist', async () => {
    await renderPage('/products?store=nowhere');

    expect(rows()).toEqual([]);
    expect(screen.getByText('No products here.')).toBeTruthy();
  });

  it('selects only what is shown and keeps the selection across stores', async () => {
    await renderPage(`/products?store=${aldi.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Select several' }));

    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    expect(screen.getByText('1 selected')).toBeTruthy();

    chooseChip('All');

    expect(screen.getByText('1 selected')).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /^Pizza flour/ }).checked).toBe(
      true,
    );
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /^Tomatoes/ }).checked).toBe(
      false,
    );
  });

  it('hides adding a product while several are selected', async () => {
    await renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Select several' }));
    expect(screen.queryByRole('button', { name: 'Add product' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Stop selecting' }));
    expect(screen.getByRole('button', { name: 'Add product' })).toBeTruthy();
  });

  it.each([
    ['no stores', [], [flour]],
    ['no products', [aldi], []],
  ])('still links to the stores with %s', async (_name, listed, owned) => {
    stores = listed;
    products = owned;
    await renderPage();

    expect(screen.getByRole('link', { name: 'Edit stores' }).getAttribute('href')).toBe(
      '/products/stores',
    );
    expect(screen.queryByRole('navigation', { name: 'Store' }) === null).toBe(listed.length === 0);
  });
});

describe('adding a product', () => {
  it('needs only a name', async () => {
    const salt: Product = { ...tomatoes, id: aldi.id, name: 'Salt', buyFresh: false };
    answerWrite = () => {
      products = [flour, salt, tomatoes];
      return json(201, salt);
    };
    await renderPage();
    const dialog = openDialog('Add product');

    fill(dialog, 'Name', 'Salt');
    save(dialog);

    expect(await screen.findByText('Salt was added')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(rows()).toHaveLength(3);
    expect(writes).toEqual([
      {
        request: 'POST /api/products',
        body: {
          name: 'Salt',
          unit: 'g',
          storeId: null,
          buyFresh: false,
          buyOften: false,
          pack: null,
          brandNote: null,
        },
      },
    ]);
  });

  it.each([
    ['the chosen store', aldi.id, aldi.id, aldi.id],
    ['no store when the chosen one does not exist', 'nowhere', '', null],
    ['no store under the filter for none', 'none', '', null],
  ])('starts with %s', async (_name, chosen, selected, sent) => {
    answerWrite = () => json(201, flour);
    await renderPage(`/products?store=${chosen}`);
    const dialog = openDialog('Add product');
    expect(dialog.getByLabelText<HTMLSelectElement>('Usual store (optional)').value).toBe(selected);

    fill(dialog, 'Name', 'Milk');
    save(dialog);

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]?.body).toMatchObject({ storeId: sent });
  });

  it('sends every field, and accepts a comma in the pack size', async () => {
    answerWrite = () => json(201, flour);
    await renderPage();
    const dialog = openDialog('Add product');

    fill(dialog, 'Name', 'Milk');
    fill(dialog, 'Usual unit', 'ml');
    fill(dialog, 'Usual store (optional)', aldi.id);
    fireEvent.click(dialog.getByLabelText(/^Buy fresh/));
    fireEvent.click(dialog.getByLabelText(/^Buy often/));
    fill(dialog, 'Pack size (optional)', '1,5');
    fill(dialog, 'Pack unit', 'l');
    fill(dialog, 'Brand note (optional)', 'Green one');
    save(dialog);

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]?.body).toEqual({
      name: 'Milk',
      unit: 'ml',
      storeId: aldi.id,
      buyFresh: true,
      buyOften: true,
      pack: { amount: 1.5, unit: 'l' },
      brandNote: 'Green one',
    });
  });

  it.each([
    ['an empty name', 'Name', ' ', 'Enter a name'],
    ['a pack of 0', 'Pack size (optional)', '0', 'Enter an amount above 0'],
    ['a pack that is not a number', 'Pack size (optional)', 'big', 'Enter a number'],
  ])('explains %s instead of sending it', async (_name, label, value, message) => {
    await renderPage();
    const dialog = openDialog('Add product');
    fill(dialog, 'Name', 'Milk');

    fill(dialog, label, value);
    save(dialog);

    expect((await dialog.findByRole('alert')).textContent).toBe(message);
    expect(writes).toEqual([]);
  });

  it('explains a pack unit that does not fit the usual unit', async () => {
    await renderPage();
    const dialog = openDialog('Add product');
    fill(dialog, 'Name', 'Milk');
    fill(dialog, 'Usual unit', 'ml');
    fill(dialog, 'Pack size (optional)', '1');
    fill(dialog, 'Pack unit', 'kg');

    save(dialog);

    expect((await dialog.findByRole('alert')).textContent).toContain('fits the usual unit');
    expect(writes).toEqual([]);
  });

  it.each([
    ['PRODUCT_NAME_TAKEN', 409, 'Another product already has this name'],
    ['STORE_NOT_FOUND', 409, 'The store was deleted'],
    ['INTERNAL_ERROR', 500, 'Not saved'],
  ])('keeps what was typed and explains %s', async (code, status, text) => {
    answerWrite = () => apiError(status, code);
    await renderPage();
    const dialog = openDialog('Add product');
    fill(dialog, 'Name', 'Tomatoes');
    fill(dialog, 'Brand note (optional)', 'Red');

    save(dialog);

    expect((await dialog.findByRole('alert')).textContent).toContain(text);
    expect(dialog.getByLabelText<HTMLInputElement>('Name').value).toBe('Tomatoes');
    expect(dialog.getByLabelText<HTMLInputElement>('Brand note (optional)').value).toBe('Red');
  });
});

describe('editing a product', () => {
  it('opens a sheet from the row, with deleting at its end', async () => {
    await renderPage();

    const sheet = openProduct('Pizza flour');

    expect(screen.getByRole('dialog', { name: 'Pizza flour' })).toBeTruthy();
    expect(sheet.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Cancel',
      'Save',
      'Delete product',
    ]);
    fireEvent.click(sheet.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(writes).toEqual([]);
  });

  it('starts with the saved values and sends them back unchanged', async () => {
    answerWrite = () => json(200, flour);
    await renderPage();

    save(openProduct('Pizza flour'));

    expect(await screen.findByText('Pizza flour was saved')).toBeTruthy();
    const { id, ...fields } = flour;
    expect(writes).toEqual([{ request: `PUT /api/products/${id}`, body: fields }]);
  });

  it('has no pack size for a product counted in packs', async () => {
    answerWrite = () => json(200, flour);
    await renderPage();
    const dialog = openProduct('Pizza flour');

    fill(dialog, 'Usual unit', 'pack');
    expect(dialog.queryByLabelText('Pack size (optional)')).toBeNull();
    expect(dialog.queryByLabelText('Pack unit')).toBeNull();
    save(dialog);

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]?.body).toMatchObject({ unit: 'pack', pack: null });
  });

  it('can give a product counted in packs another unit and a pack size', async () => {
    products = [{ ...flour, unit: 'pack', pack: null }];
    answerWrite = () => json(200, flour);
    await renderPage();
    const dialog = openProduct('Pizza flour');

    fill(dialog, 'Usual unit', 'g');
    fill(dialog, 'Pack size (optional)', '500');
    save(dialog);

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]?.body).toMatchObject({ unit: 'g', pack: { amount: 500, unit: 'g' } });
  });

  it('clears the pack size when it is emptied', async () => {
    answerWrite = () => json(200, flour);
    await renderPage();
    const dialog = openProduct('Pizza flour');

    fill(dialog, 'Pack size (optional)', '');
    save(dialog);

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]?.body).toMatchObject({ pack: null });
  });

  it('saves no store when the chosen one was deleted meanwhile', async () => {
    stores = [];
    answerWrite = () => json(200, flour);
    await renderPage();

    save(openProduct('Pizza flour'));

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]?.body).toMatchObject({ storeId: null });
  });

  it('keeps the typed changes when someone else deleted the product', async () => {
    answerWrite = () => {
      products = [tomatoes];
      return apiError(404, 'NOT_FOUND');
    };
    await renderPage();
    const dialog = openProduct('Pizza flour');

    fill(dialog, 'Name', 'Bread flour');
    save(dialog);

    expect((await dialog.findByRole('alert')).textContent).toContain('This product was deleted');
    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(dialog.getByLabelText<HTMLInputElement>('Name').value).toBe('Bread flour');

    fireEvent.click(dialog.getByRole('button', { name: 'Delete product' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Pizza flour was already deleted')).toBeTruthy();
  });
});

describe('deleting a product', () => {
  it('asks first, then deletes', async () => {
    answerWrite = () => {
      products = [tomatoes];
      return new Response(null, { status: 204 });
    };
    await renderPage();
    const dialog = openDeletion('Pizza flour');
    expect(writes).toEqual([]);

    fireEvent.click(dialog.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Pizza flour was deleted')).toBeTruthy();
    expect(rows()).toHaveLength(1);
    expect(writes.map(({ request }) => request)).toEqual([`DELETE /api/products/${flour.id}`]);
  });

  it.each([
    [
      { recipes: ['Bread', 'Pizza'], people: [] },
      'Not deleted. These recipes use it: Bread, Pizza.',
    ],
    [
      { recipes: [], people: ['Ana', 'Mia'] },
      'Not deleted. These people are allergic to it or dislike it: Ana, Mia.',
    ],
    [
      { recipes: ['Bread'], people: ['Mia'] },
      'Not deleted. These recipes use it: Bread. These people are allergic to it or dislike it: Mia.',
    ],
  ])('says what keeps the product from being deleted: %j', async (details, message) => {
    answerWrite = () => apiError(409, 'PRODUCT_IN_USE', details);
    await renderPage();
    const dialog = openDeletion('Pizza flour');

    fireEvent.click(dialog.getByRole('button', { name: 'Delete' }));

    expect((await dialog.findByRole('alert')).textContent).toBe(message);
    expect(rows()).toHaveLength(2);
  });

  it('closes when someone else already deleted the product', async () => {
    answerWrite = () => {
      products = [tomatoes];
      return apiError(404, 'NOT_FOUND');
    };
    await renderPage();

    fireEvent.click(openDeletion('Pizza flour').getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });
});

describe('changing several products', () => {
  const salt: Product = { ...tomatoes, id: aldi.id, name: 'Salt', buyFresh: false };

  const startSelecting = async (): Promise<void> => {
    products = [flour, salt, tomatoes];
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Select several' }));
  };

  it('sets the store and "buy fresh" of the selected products in one request', async () => {
    answerWrite = () => new Response(null, { status: 204 });
    await startSelecting();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Change' }).disabled).toBe(true);
    tick(/^Salt/);
    tick(/^Pizza flour/);
    tick(/^Tomatoes/);
    tick(/^Pizza flour/);
    expect(screen.getByText('2 selected')).toBeTruthy();

    const dialog = openDialog('Change');
    fill(dialog, 'Usual store', aldi.id);
    fill(dialog, 'Buy fresh', 'on');
    save(dialog);

    expect(await screen.findByText('2 products changed')).toBeTruthy();
    expect(screen.getByText('0 selected')).toBeTruthy();
    expect(writes).toEqual([
      {
        request: 'PATCH /api/products/bulk',
        body: { productIds: [salt.id, tomatoes.id], storeId: aldi.id, buyFresh: true },
      },
    ]);
  });

  it.each([
    ['Usual store', '', { storeId: null }],
    ['Buy fresh', 'off', { buyFresh: false }],
    ['Buy often', 'on', { buyOften: true }],
  ])('changes only %s when only that is chosen', async (label, value, change) => {
    answerWrite = () => new Response(null, { status: 204 });
    await startSelecting();
    tick(/^Salt/);

    const dialog = openDialog('Change');
    fill(dialog, label, value);
    save(dialog);

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]?.body).toEqual({ productIds: [salt.id], ...change });
  });

  it('gives the products without a store one in a batch, and they leave that view', async () => {
    answerWrite = () => {
      products = [flour, { ...salt, storeId: aldi.id }, { ...tomatoes, storeId: aldi.id }];
      return new Response(null, { status: 204 });
    };
    products = [flour, salt, tomatoes];
    await renderPage('/products?store=none');
    fireEvent.click(screen.getByRole('button', { name: 'Select several' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    expect(screen.getByText('2 selected')).toBeTruthy();

    const dialog = openDialog('Change');
    fill(dialog, 'Usual store', aldi.id);
    save(dialog);

    expect(await screen.findByText('2 products changed')).toBeTruthy();
    expect(screen.getByText('0 selected')).toBeTruthy();
    expect(screen.getByText('No products here.')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(writes[0]?.body).toEqual({ productIds: [salt.id, tomatoes.id], storeId: aldi.id });
  });

  it('keeps the selection while searching, and selects everything shown', async () => {
    await startSelecting();
    const search = screen.getByLabelText('Search products');

    tick(/^Salt/);
    fireEvent.change(search, { target: { value: 'to' } });
    expect(rows()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));

    expect(screen.getByText('2 selected')).toBeTruthy();
  });

  it('asks what to change when nothing is chosen', async () => {
    await startSelecting();
    tick(/^Salt/);
    const dialog = openDialog('Change');

    save(dialog);

    expect((await dialog.findByRole('alert')).textContent).toBe('Choose something to change.');
    expect(writes).toEqual([]);
  });

  it('keeps the choice and the selection when saving fails, and can save again', async () => {
    await startSelecting();
    tick(/^Salt/);
    const dialog = openDialog('Change');
    fill(dialog, 'Usual store', aldi.id);

    save(dialog);

    expect((await dialog.findByRole('alert')).textContent).toContain('Not saved');
    expect(dialog.getByLabelText<HTMLSelectElement>('Usual store').value).toBe(aldi.id);
    expect(screen.getByText('1 selected')).toBeTruthy();

    answerWrite = () => new Response(null, { status: 204 });
    save(dialog);
    expect(await screen.findByText('1 product changed')).toBeTruthy();
  });

  it('forgets the selection when selecting stops', async () => {
    await startSelecting();
    tick(/^Salt/);

    fireEvent.click(screen.getByRole('button', { name: 'Stop selecting' }));
    expect(screen.queryByRole('checkbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Select several' }));

    expect(screen.getByText('0 selected')).toBeTruthy();
  });
});
