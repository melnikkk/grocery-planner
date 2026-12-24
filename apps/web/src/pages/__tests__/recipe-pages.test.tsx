import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product, Recipe } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { apiError, json } from '@/test-support/api-responses';
import { NewRecipePage } from '../new-recipe-page';
import { RecipePage } from '../recipe-page';
import { RecipesPage } from '../recipes-page';

const product = (id: string, name: string, unit: Product['unit']): Product => ({
  id,
  name,
  unit,
  storeId: null,
  buyFresh: false,
  pack: null,
  brandNote: null,
});

const flour = product('22222222-2222-4222-8222-222222222222', 'Pizza flour', 'g');
const salt = product('33333333-3333-4333-8333-333333333333', 'Salt', 'tsp');
const basil = product('44444444-4444-4444-8444-444444444444', 'Basil', 'pcs');

const pizza: Recipe = {
  id: '55555555-5555-4555-8555-555555555555',
  name: 'Pizza',
  portions: 4,
  sourceUrl: 'https://example.com/pizza',
  note: 'Rest the dough.',
  ingredients: [
    { product: flour, quantity: { amount: 1.5, unit: 'kg' } },
    { product: salt, quantity: null },
  ],
};

let recipes: Array<Recipe> = [];
let products: Array<Product> = [];
let writes: Array<{ request: string; body: unknown }> = [];
let answerWrite: (path: string) => Response;

beforeEach(() => {
  recipes = [];
  products = [flour, salt];
  writes = [];
  answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method !== 'GET') {
      writes.push({
        request: `${init.method} ${path}`,
        body: JSON.parse(await new Response(init.body).text()),
      });
      return answerWrite(path);
    }
    if (path === '/api/products') {
      return json(200, products);
    }
    if (path === '/api/recipes') {
      return json(200, recipes);
    }
    const found = recipes.find((recipe) => path === `/api/recipes/${recipe.id}`);
    return found === undefined ? apiError(404, 'NOT_FOUND') : json(200, found);
  });
});

const renderAt = async (path: string) => {
  const router = createMemoryRouter(
    [
      { path: '/recipes', element: <RecipesPage /> },
      { path: '/recipes/new', element: <NewRecipePage /> },
      { path: '/recipes/:id', element: <RecipePage /> },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  await waitFor(() => expect(screen.queryByText(/^Loading/)).toBeNull());
  return router;
};

const fill = (label: string, value: string): void => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const click = (name: string | RegExp): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const openPicker = async () => {
  click('Add ingredient');
  const dialog = within(screen.getByRole('dialog'));
  await dialog.findByLabelText('Search products');
  return dialog;
};

const pick = async (name: string): Promise<void> => {
  const dialog = await openPicker();
  fireEvent.click(dialog.getByRole('button', { name }));
};

const row = (name: string) => within(screen.getByRole('group', { name }));

const valueOf = (label: string): string => screen.getByLabelText<HTMLInputElement>(label).value;

const startRecipe = async () => {
  const router = await renderAt('/recipes/new');
  fill('Name', 'Pizza');
  fill('Portions', '4');
  return router;
};

describe('the recipe list', () => {
  it('says what belongs there and offers to add one', async () => {
    await renderAt('/recipes');

    expect(screen.getByText(/No recipes yet/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Add recipe' }).getAttribute('href')).toBe(
      '/recipes/new',
    );
  });

  it('links to each recipe', async () => {
    recipes = [pizza];
    await renderAt('/recipes');

    expect(screen.getByRole('link', { name: 'Pizza' }).getAttribute('href')).toBe(
      `/recipes/${pizza.id}`,
    );
  });
});

describe('a saved recipe', () => {
  it('shows everything, and opens the source link in a new tab', async () => {
    recipes = [pizza];
    await renderAt(`/recipes/${pizza.id}`);

    expect(screen.getByRole('heading', { name: 'Pizza' })).toBeTruthy();
    expect(screen.getByText('Portions: 4')).toBeTruthy();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Pizza flour1.5 kg',
      'Saltto taste',
    ]);
    expect(screen.getByText('Rest the dough.')).toBeTruthy();
    const link = screen.getByRole('link', { name: 'https://example.com/pizza' });
    expect([link.getAttribute('target'), link.getAttribute('rel')]).toEqual([
      '_blank',
      'noopener noreferrer',
    ]);
  });

  it('says when it does not exist', async () => {
    await renderAt(`/recipes/${pizza.id}`);

    expect((await screen.findByRole('alert')).textContent).toBe('This recipe does not exist.');
  });
});

describe('adding a recipe', () => {
  it('saves it and replaces the form with the saved recipe', async () => {
    answerWrite = () => {
      recipes = [pizza];
      return json(201, pizza);
    };
    const router = await startRecipe();
    await pick('Pizza flour');
    await pick('Salt');
    fireEvent.change(row('Pizza flour').getByLabelText('Amount'), { target: { value: '1,5' } });
    fireEvent.change(row('Pizza flour').getByLabelText('Unit'), { target: { value: 'kg' } });
    fill('Source link (optional)', ' https://example.com/pizza ');
    fill('Note (optional)', 'Rest the dough.');

    click('Save');

    expect(await screen.findByRole('heading', { name: 'Pizza' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/recipes/${pizza.id}`);
    expect(router.state.historyAction).toBe('REPLACE');
    expect(writes).toEqual([
      {
        request: 'POST /api/recipes',
        body: {
          name: 'Pizza',
          portions: 4,
          sourceUrl: 'https://example.com/pizza',
          note: 'Rest the dough.',
          ingredients: [
            { productId: flour.id, quantity: { amount: 1.5, unit: 'kg' } },
            { productId: salt.id, quantity: null },
          ],
        },
      },
    ]);
  });

  it('starts an ingredient with the usual unit and focuses its amount', async () => {
    await startRecipe();

    await pick('Salt');

    expect(row('Salt').getByLabelText<HTMLSelectElement>('Unit').value).toBe('tsp');
    await waitFor(() => expect(document.activeElement).toBe(row('Salt').getByLabelText('Amount')));
  });

  it('does not let a product be added twice, and lets it be removed', async () => {
    await startRecipe();
    await pick('Salt');

    const dialog = await openPicker();
    const added = dialog.getByRole<HTMLButtonElement>('button', { name: /^Salt/ });
    expect([added.disabled, added.textContent]).toEqual([true, 'SaltAlready added']);
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    click('Remove Salt');

    expect(screen.queryByRole('group', { name: 'Salt' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add ingredient' }));
  });

  it.each([
    ['an empty name', 'Name', ' ', 'Enter a name'],
    ['no portions', 'Portions', '', 'Enter a whole number, 1 or more'],
    ['half a portion', 'Portions', '1.5', 'Enter a whole number, 1 or more'],
    ['a link that is not one', 'Source link (optional)', 'pizza', 'Enter a web address'],
  ])('explains %s instead of sending it', async (_name, label, value, message) => {
    await startRecipe();
    await pick('Salt');

    fill(label, value);
    click('Save');

    expect((await screen.findByRole('alert')).textContent).toContain(message);
    expect(writes).toEqual([]);
  });

  it('explains an amount that is not above 0', async () => {
    await startRecipe();
    await pick('Salt');
    fireEvent.change(row('Salt').getByLabelText('Amount'), { target: { value: '0' } });

    click('Save');

    expect((await row('Salt').findByRole('alert')).textContent).toBe('Enter an amount above 0');
    expect(writes).toEqual([]);
  });

  it('asks for at least one ingredient', async () => {
    await startRecipe();

    click('Save');

    expect((await screen.findByRole('alert')).textContent).toBe('Add at least one ingredient');
    expect(writes).toEqual([]);
  });

  it('creates a missing product without losing what was typed', async () => {
    answerWrite = () => {
      products = [basil, flour, salt];
      return json(201, basil);
    };
    await startRecipe();
    await pick('Salt');
    const dialog = await openPicker();
    fireEvent.change(dialog.getByLabelText('Search products'), { target: { value: ' Basil ' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Create a new product' }));
    expect(dialog.getByLabelText<HTMLInputElement>('Name').value).toBe('Basil');
    fireEvent.change(dialog.getByLabelText('Usual unit'), { target: { value: 'pcs' } });

    fireEvent.click(dialog.getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(row('Basil').getByLabelText<HTMLSelectElement>('Unit').value).toBe('pcs');
    expect(screen.getByRole('group', { name: 'Salt' })).toBeTruthy();
    expect([valueOf('Name'), valueOf('Portions')]).toEqual(['Pizza', '4']);
    expect(writes).toEqual([
      {
        request: 'POST /api/products',
        body: {
          name: 'Basil',
          unit: 'pcs',
          storeId: null,
          buyFresh: false,
          pack: null,
          brandNote: null,
        },
      },
    ]);
  });

  it('shows a taken product name on the name', async () => {
    answerWrite = () => apiError(409, 'PRODUCT_NAME_TAKEN');
    await startRecipe();
    const dialog = await openPicker();
    fireEvent.click(dialog.getByRole('button', { name: 'Create a new product' }));
    fireEvent.change(dialog.getByLabelText('Name'), { target: { value: 'salt' } });

    fireEvent.click(dialog.getByRole('button', { name: 'Create' }));

    expect((await dialog.findByRole('alert')).textContent).toContain('already has this name');
    expect(dialog.getByLabelText('Name').getAttribute('aria-invalid')).toBe('true');
  });

  it('keeps everything when saving fails', async () => {
    await startRecipe();
    await pick('Salt');

    click('Save');

    expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
    expect(valueOf('Name')).toBe('Pizza');
    expect(screen.getByRole('group', { name: 'Salt' })).toBeTruthy();
  });

  it('marks the ingredient whose product was deleted, until it is removed', async () => {
    products = [basil, flour, salt];
    answerWrite = () => apiError(409, 'PRODUCT_NOT_FOUND', { productIds: [salt.id] });
    await startRecipe();
    await pick('Pizza flour');
    await pick('Salt');
    await pick('Basil');
    const marked = (name: string) => row(name).queryByText('This product was deleted.');

    click('Save');

    expect((await screen.findByRole('alert')).textContent).toContain('A product was deleted');
    expect([marked('Pizza flour'), marked('Basil')]).toEqual([null, null]);
    expect(marked('Salt')).not.toBeNull();

    click('Remove Pizza flour');
    expect(marked('Salt')).not.toBeNull();
    expect(marked('Basil')).toBeNull();

    click('Remove Salt');
    expect(screen.queryByText('This product was deleted.')).toBeNull();

    answerWrite = () => {
      recipes = [pizza];
      return json(201, pizza);
    };
    click('Save');

    expect(await screen.findByRole('heading', { name: 'Pizza' })).toBeTruthy();
    expect(writes.at(-1)?.body).toMatchObject({
      ingredients: [{ productId: basil.id, quantity: null }],
    });
  });
});
