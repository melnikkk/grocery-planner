import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Eater } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { apiError, json } from '@/test-support/api-responses';
import type { Write } from '@/test-support/list-server';
import { product } from '@/test-support/products';
import { receiveEvent } from '@/test-support/receive-event';
import { restrictionTo } from '@/test-support/restrictions';
import { RestrictionsPage } from '../restrictions-page';

const peanuts = product(1, 'Peanuts');
const milk = product(2, 'Milk');

const ana: Eater = {
  kind: 'member',
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Ana',
  restrictions: [restrictionTo(peanuts, 'allergy')],
};
const mia: Eater = {
  kind: 'person',
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Mia',
  restrictions: [],
};

let eaters: Array<Eater>;
let writes: Array<Write>;
let answerWrite: () => Response;
let client = createQueryClient();

beforeEach(() => {
  eaters = [ana, mia];
  writes = [];
  answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method === 'GET') {
      return json(200, path === '/api/people' ? eaters : [milk, peanuts]);
    }
    writes.push({
      request: `${init.method} ${path}`,
      body: init.body ? JSON.parse(await new Response(init.body).text()) : undefined,
    });
    return answerWrite();
  });
});

const renderPage = async (): Promise<void> => {
  client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RestrictionsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole('region', { name: ana.name });
};

const click = (name: string | RegExp): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const entriesOf = (name: string) =>
  within(screen.getByRole('region', { name }))
    .queryAllByRole('listitem')
    .map((item) => item.textContent);

const pickFor = async (name: string, picked: string): Promise<void> => {
  click(`Add an allergy or dislike for ${name}`);
  fireEvent.click(await screen.findByRole('button', { name: picked }));
};

describe('allergies and dislikes', () => {
  it('shows the entries of members and of people without the app', async () => {
    eaters = [ana, { ...mia, restrictions: [restrictionTo(milk, 'dislike')] }];
    await renderPage();

    expect(entriesOf('Ana')).toEqual(['Peanuts, Allergy']);
    expect(entriesOf('Mia')).toEqual(['Milk, Dislike']);
    expect(
      screen.getByText(/One-off items on a list are only text, so they are not checked/),
    ).toBeTruthy();
    expect(document.title).toBe('Allergies and dislikes | Grocery Planner');
    expect(screen.getByRole('link', { name: 'Back to household' }).getAttribute('href')).toBe(
      '/household',
    );
  });

  it('adds one by choosing the product and then the type', async () => {
    answerWrite = () => {
      const added = restrictionTo(milk, 'dislike');
      eaters = [ana, { ...mia, restrictions: [added] }];
      return json(201, added);
    };
    await renderPage();

    await pickFor('Mia', 'Milk');
    expect(writes).toEqual([]);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Allergy' }));
    click('Dislike');

    expect(await screen.findByText('Milk was added for Mia')).toBeTruthy();
    expect(entriesOf('Mia')).toEqual(['Milk, Dislike']);
    expect(writes).toEqual([
      {
        request: 'POST /api/restrictions',
        body: { eater: { kind: 'person', id: mia.id }, productId: milk.id, type: 'dislike' },
      },
    ]);
  });

  it('does not offer a product the person already has an entry for', async () => {
    await renderPage();

    click('Add an allergy or dislike for Ana');

    const dialog = within(screen.getByRole('dialog', { name: 'Add for Ana' }));
    const listed = await dialog.findByRole<HTMLButtonElement>('button', { name: /^Peanuts/ });
    expect(listed.disabled).toBe(true);
    expect(dialog.getByRole<HTMLButtonElement>('button', { name: 'Milk' }).disabled).toBe(false);
  });

  it.each([
    [apiError(500, 'INTERNAL_ERROR'), 'Not saved. Check your connection and try again.'],
    [apiError(409, 'RESTRICTION_EXISTS'), 'Not saved. Mia already has an entry for this product.'],
    [apiError(409, 'PRODUCT_NOT_FOUND'), 'Not saved. This product was deleted.'],
  ])('keeps the choice when adding fails', async (answer, message) => {
    answerWrite = () => answer;
    await renderPage();
    await pickFor('Mia', 'Milk');

    click('Allergy');

    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(screen.getByRole('dialog', { name: 'Mia: Milk' })).toBeTruthy();
  });

  it('changes the type', async () => {
    answerWrite = () => {
      const changed = restrictionTo(peanuts, 'dislike');
      eaters = [{ ...ana, restrictions: [changed] }, mia];
      return json(200, changed);
    };
    await renderPage();

    click(/^Peanuts/);
    click('Change to dislike');

    expect(await screen.findByText('Peanuts was changed to dislike')).toBeTruthy();
    expect(entriesOf('Ana')).toEqual(['Peanuts, Dislike']);
    expect(writes.map(({ body }) => body)).toEqual([{ type: 'dislike' }]);
  });

  it('removes one, and moves the focus to the title', async () => {
    answerWrite = () => {
      eaters = [{ ...ana, restrictions: [] }, mia];
      return new Response(null, { status: 204 });
    };
    await renderPage();

    click(/^Peanuts/);
    click('Remove');

    expect(await screen.findByText('Peanuts was removed for Ana')).toBeTruthy();
    expect(entriesOf('Ana')).toEqual([]);
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });

  it('closes an open entry that someone else removed', async () => {
    await renderPage();
    click(/^Peanuts/);

    eaters = [{ ...ana, restrictions: [] }, mia];
    await receiveEvent(client, { topic: 'restrictions' });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('follows a change of the members', async () => {
    await renderPage();

    eaters = [ana, { ...mia, kind: 'member', name: 'ben@example.com' }];
    await receiveEvent(client, { topic: 'household' });

    expect(await screen.findByRole('region', { name: 'ben@example.com' })).toBeTruthy();
  });
});

describe('people without the app', () => {
  it('are added with just a name', async () => {
    answerWrite = () => {
      eaters = [ana, mia, { ...mia, id: milk.id, name: 'Leo' }];
      return json(201, { id: milk.id, name: 'Leo' });
    };
    await renderPage();

    click('Add a person without the app');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' Leo ' } });
    click('Save');

    expect(await screen.findByText('Leo was added')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Leo' })).toBeTruthy();
    expect(writes).toEqual([{ request: 'POST /api/people', body: { name: 'Leo' } }]);
  });

  it('can be edited or removed here, but members cannot', async () => {
    await renderPage();

    expect(screen.queryByRole('button', { name: 'Edit or remove Ana' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit or remove Mia' })).toBeTruthy();
  });

  it('keeps the typed name when saving fails', async () => {
    answerWrite = () => apiError(404, 'NOT_FOUND');
    await renderPage();
    click('Edit or remove Mia');

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mia Rose' } });
    click('Save');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Not saved. This person was removed.',
    );
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Mia Rose');
  });

  it('are removed after a confirmation that names the consequence', async () => {
    answerWrite = () => {
      eaters = [ana];
      return new Response(null, { status: 204 });
    };
    await renderPage();

    click('Edit or remove Mia');
    click('Remove person');
    const dialog = within(screen.getByRole('alertdialog', { name: 'Remove Mia?' }));
    expect(dialog.getByText('Their allergies and dislikes will be removed too.')).toBeTruthy();
    expect(writes).toEqual([]);
    await act(async () => {
      fireEvent.click(dialog.getByRole('button', { name: 'Remove' }));
    });

    expect(await screen.findByText('Mia was removed')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Mia' })).toBeNull();
    expect(writes).toEqual([{ request: `DELETE /api/people/${mia.id}`, body: undefined }]);
  });
});
