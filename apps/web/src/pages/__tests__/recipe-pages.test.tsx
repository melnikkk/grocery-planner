import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Eater, Product, Recipe } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { SessionContext } from '@/auth/session-context';
import { queryKeys } from '@/shared/api/query-keys';
import { apiError, json } from '@/test-support/api-responses';
import { session } from '@/test-support/session';
import { EditRecipePage } from '../edit-recipe-page';
import { NewRecipePage } from '../new-recipe-page';
import { RecipePage } from '../recipe-page';
import { RecipesPage } from '../recipes-page';

const product = (id: string, name: string, unit: Product['unit']): Product => ({
  id,
  name,
  unit,
  storeId: null,
  buyFresh: false,
  buyOften: false,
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
let eaters: Array<Eater> = [];
let writes: Array<{ request: string; body: unknown }> = [];
let answerWrite: (path: string) => Response | Promise<Response>;
let client: ReturnType<typeof createQueryClient>;
let reads: Array<string> = [];
let heldReads: PromiseWithResolvers<void> | undefined;

beforeEach(() => {
  recipes = [];
  products = [flour, salt];
  eaters = [];
  writes = [];
  reads = [];
  heldReads = undefined;
  answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method !== 'GET') {
      writes.push({
        request: `${init.method} ${path}`,
        body: init.body ? JSON.parse(await new Response(init.body).text()) : undefined,
      });
      return answerWrite(path);
    }
    reads.push(path);
    await heldReads?.promise;
    if (path === '/api/products') {
      return json(200, products);
    }
    if (path === '/api/people') {
      return json(200, eaters);
    }
    if (path === '/api/recipes') {
      return json(
        200,
        recipes.map((recipe) => ({
          ...recipe,
          productIds: recipe.ingredients.map(({ product: { id } }) => id),
        })),
      );
    }
    const found = recipes.find((recipe) => path === `/api/recipes/${recipe.id}`);
    return found === undefined ? apiError(404, 'NOT_FOUND') : json(200, found);
  });
});

// As on a slow connection, where the next screen has only what was fetched before it opened.
const holdReadsFrom = (router: ReturnType<typeof createMemoryRouter>, pathname: string): void => {
  router.subscribe(({ location }) => {
    if (location.pathname === pathname) {
      heldReads ??= Promise.withResolvers<void>();
    }
  });
};

const renderAt = async (path: string) => {
  const router = createMemoryRouter(
    [
      { path: '/recipes', element: <RecipesPage /> },
      { path: '/recipes/new', element: <NewRecipePage /> },
      { path: '/recipes/:id', element: <RecipePage /> },
      { path: '/recipes/:id/edit', element: <EditRecipePage /> },
    ],
    { initialEntries: [path] },
  );
  client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <SessionContext value={session}>
        <RouterProvider router={router} />
      </SessionContext>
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

const marked = (name: string) => row(name).queryByText('This product was deleted.');

const valueOf = (label: string): string => screen.getByLabelText<HTMLInputElement>(label).value;

const listed = () => screen.queryAllByRole('listitem').map((item) => item.textContent);

const quantityOf = (name: string) =>
  ['Amount', 'Unit'].map((label) => row(name).getByLabelText<HTMLInputElement>(label).value);

const editPizza = async () => {
  recipes = [pizza];
  const router = await renderAt(`/recipes/${pizza.id}/edit`);
  await screen.findByLabelText('Name');
  return router;
};

const openActions = (): void => {
  click('More actions for Pizza');
};

const confirmDeletion = async () => {
  recipes = [pizza];
  const router = await renderAt(`/recipes/${pizza.id}`);
  openActions();
  click('Delete');
  const dialog = within(screen.getByRole('alertdialog'));
  expect(dialog.getByText('It will be deleted for everyone in the household.')).toBeTruthy();
  fireEvent.click(dialog.getByRole('button', { name: 'Delete' }));
  return router;
};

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

    expect(screen.getByRole('link', { name: /^Pizza/ }).getAttribute('href')).toBe(
      `/recipes/${pizza.id}`,
    );
  });
});

describe('searching the recipes', () => {
  it('finds them by part of the name, ignoring case', async () => {
    recipes = [{ ...pizza, id: flour.id, name: 'Pancakes' }, pizza];
    await renderAt('/recipes');

    fill('Search recipes', ' IZZ ');
    expect(listed()).toEqual(['Pizza, 4 portions · 2 ingredients']);

    fill('Search recipes', 'soup');
    expect(listed()).toEqual([]);
    expect(screen.getByText('No recipe matches “soup”.')).toBeTruthy();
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

  it('offers adding it to a menu as the main action, and the rest behind the dots', async () => {
    recipes = [pizza];
    await renderAt(`/recipes/${pizza.id}`);
    expect(screen.getByRole('button', { name: 'Add to a menu' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();

    openActions();

    const sheet = within(screen.getByRole('dialog', { name: 'Pizza' }));
    expect(sheet.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe(
      `/recipes/${pizza.id}/edit`,
    );
    expect(sheet.getByRole('button', { name: 'Delete' })).toBeTruthy();
  });

  it('returns the focus to the dots after the actions are closed', async () => {
    recipes = [pizza];
    await renderAt(`/recipes/${pizza.id}`);
    openActions();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'More actions for Pizza' }),
    );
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
          buyOften: false,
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

// What a live update, or a change made by someone else, does.
const refresh = (): Promise<void> =>
  act(() => client.invalidateQueries({ queryKey: queryKeys.topic('recipes') }));

describe('editing a recipe', () => {
  it('starts from every saved field, keeping “to taste” with the usual unit', async () => {
    await editPizza();

    expect(['Name', 'Portions', 'Source link (optional)', 'Note (optional)'].map(valueOf)).toEqual([
      'Pizza',
      '4',
      'https://example.com/pizza',
      'Rest the dough.',
    ]);
    expect(quantityOf('Pizza flour')).toEqual(['1.5', 'kg']);
    expect(quantityOf('Salt')).toEqual(['', 'tsp']);
  });

  it('saves the whole recipe and replaces the form with it', async () => {
    const router = await editPizza();
    answerWrite = () => {
      recipes = [{ ...pizza, name: 'Calzone' }];
      return json(200, recipes[0]);
    };
    fill('Name', 'Calzone');

    click('Save');

    expect(await screen.findByRole('heading', { name: 'Calzone' })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/recipes/${pizza.id}`);
    expect(router.state.historyAction).toBe('REPLACE');
    expect(writes).toEqual([
      {
        request: `PUT /api/recipes/${pizza.id}`,
        body: {
          name: 'Calzone',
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

  it('also refreshes the menus, which show recipe names', async () => {
    await editPizza();
    client.setQueryData(queryKeys.topic('menus'), []);
    answerWrite = () => json(200, pizza);

    click('Save');

    await waitFor(() => expect(client.getQueryData(queryKeys.topic('menus'))).toBeUndefined());
  });

  it('never shows the old values on the recipe that was open before', async () => {
    recipes = [pizza];
    const router = await renderAt(`/recipes/${pizza.id}`);
    openActions();
    fireEvent.click(screen.getByRole('link', { name: 'Edit' }));
    await screen.findByLabelText('Name');
    answerWrite = () => {
      recipes = [{ ...pizza, name: 'Calzone' }];
      return json(200, recipes[0]);
    };
    holdReadsFrom(router, `/recipes/${pizza.id}`);
    fill('Name', 'Calzone');

    click('Save');

    expect(await screen.findByText('Loading the recipe…')).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/recipes/${pizza.id}`);
    expect(screen.queryByText('Pizza')).toBeNull();
    heldReads?.resolve();
    expect(await screen.findByRole('heading', { name: 'Calzone' })).toBeTruthy();
  });

  it('does not wait for, or refetch, a recipe that is not open', async () => {
    const bread = { ...pizza, id: basil.id, name: 'Bread' };
    recipes = [bread, pizza];
    const router = await renderAt(`/recipes/${bread.id}`);
    await act(() => router.navigate(`/recipes/${pizza.id}`));
    await screen.findByRole('heading', { name: 'Pizza' });
    await act(() => router.navigate(`/recipes/${pizza.id}/edit`));
    await screen.findByLabelText('Name');
    answerWrite = () => json(200, pizza);
    reads = [];

    click('Save');

    expect(await screen.findByRole('heading', { name: 'Pizza' })).toBeTruthy();
    expect(reads).not.toContain(`/api/recipes/${bread.id}`);
  });

  it('starts from the current recipe, not from the one shown earlier', async () => {
    recipes = [pizza];
    await renderAt(`/recipes/${pizza.id}`);
    recipes = [{ ...pizza, name: 'Calzone' }];

    openActions();
    fireEvent.click(screen.getByRole('link', { name: 'Edit' }));

    expect((await screen.findByLabelText<HTMLInputElement>('Name')).value).toBe('Calzone');
  });

  it('keeps the input when saving fails', async () => {
    await editPizza();
    fill('Name', 'Calzone');

    click('Save');

    expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
    expect(valueOf('Name')).toBe('Calzone');
  });

  it('keeps the input when someone else changes and then deletes the recipe', async () => {
    await editPizza();
    fill('Name', 'Calzone');
    recipes = [{ ...pizza, name: 'Focaccia' }];
    await refresh();
    recipes = [];
    await refresh();
    answerWrite = () => apiError(404, 'NOT_FOUND');

    click('Save');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Not saved. This recipe was deleted.',
    );
    expect(valueOf('Name')).toBe('Calzone');
    expect(screen.getByRole('group', { name: 'Salt' })).toBeTruthy();
  });

  it('says when the recipe does not exist', async () => {
    await renderAt(`/recipes/${pizza.id}/edit`);

    expect((await screen.findByRole('alert')).textContent).toBe('This recipe does not exist.');
    expect(screen.queryByLabelText('Name')).toBeNull();
  });
});

describe('deleting a recipe', () => {
  // The live update about the deletion can arrive before the answer to it.
  it('returns to the list, without saying that the recipe is missing on the way', async () => {
    const answer = Promise.withResolvers<Response>();
    answerWrite = () => answer.promise;
    const router = await confirmDeletion();
    recipes = [];

    await refresh();
    // React Query tells the components in a later task.
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(screen.queryByText('Recipe not found')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Pizza' })).toBeTruthy();
    await act(async () => {
      answer.resolve(new Response(null, { status: 204 }));
    });
    expect(await screen.findByText(/No recipes yet/)).toBeTruthy();
    expect(router.state.location.pathname).toBe('/recipes');
    expect(router.state.historyAction).toBe('REPLACE');
    expect(writes).toEqual([{ request: `DELETE /api/recipes/${pizza.id}`, body: undefined }]);
  });

  it('never shows the deleted recipe in the list that was open before', async () => {
    recipes = [pizza];
    const router = await renderAt('/recipes');
    fireEvent.click(screen.getByRole('link', { name: /^Pizza/ }));
    answerWrite = () => {
      recipes = [];
      return new Response(null, { status: 204 });
    };
    holdReadsFrom(router, '/recipes');
    fireEvent.click(await screen.findByRole('button', { name: 'More actions for Pizza' }));
    click('Delete');

    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    expect(await screen.findByText('Loading the recipes…')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /^Pizza/ })).toBeNull();
    heldReads?.resolve();
    expect(await screen.findByText(/No recipes yet/)).toBeTruthy();
  });

  it('keeps the recipe and says so when it fails', async () => {
    await confirmDeletion();

    expect((await screen.findByRole('alert')).textContent).toContain('Not deleted');
    expect(screen.getByRole('heading', { name: 'Pizza' })).toBeTruthy();
  });

  it('by someone else replaces the open recipe with a message', async () => {
    recipes = [pizza];
    await renderAt(`/recipes/${pizza.id}`);
    recipes = [];

    await refresh();

    expect((await screen.findByRole('alert')).textContent).toBe('This recipe does not exist.');
    expect(screen.queryByText('Rest the dough.')).toBeNull();
  });
});
