import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ListedStore } from '@grocery-planner/shared';
import { createQueryClient } from '@/app/query-client';
import { LiveUpdates } from '@/shared/api/live-updates';
import { apiError, json } from '@/test-support/api-responses';
import { FakeEventSource } from '@/test-support/fake-event-source';
import { StoresSection } from '../components/stores-section';

const aldi: ListedStore = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Aldi',
  productCount: 0,
};
const lidl: ListedStore = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Lidl',
  productCount: 0,
};

let stores: Array<ListedStore> = [];
let writes: Array<string> = [];
let answerRead: () => Response;
let answerWrite: () => Response | Promise<Response>;

beforeEach(() => {
  stores = [aldi, lidl];
  writes = [];
  answerRead = () => json(200, stores);
  answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method === 'GET') {
      return answerRead();
    }
    writes.push(`${init.method} ${path} ${await new Response(init.body).text()}`.trim());
    return answerWrite();
  });
});

const renderSection = (): void => {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <LiveUpdates />
      <StoresSection />
    </QueryClientProvider>,
  );
};

const renderLoaded = async (): Promise<void> => {
  renderSection();
  await screen.findByText(aldi.name);
};

const nameInput = () => screen.getByLabelText<HTMLInputElement>('Name');

const openAdding = (): HTMLElement => {
  fireEvent.click(screen.getByRole('button', { name: 'Add a store' }));
  return screen.getByRole('dialog', { name: 'Add a store' });
};

const save = (name: string): void => {
  fireEvent.change(nameInput(), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
};

const submitNew = (name: string): void => {
  openAdding();
  save(name);
};

const openStore = (store: ListedStore) => {
  fireEvent.click(screen.getByRole('button', { name: store.name }));
  return within(screen.getByRole('dialog', { name: store.name }));
};

const submitRename = (dialog: ReturnType<typeof openStore>, name: string): void => {
  fireEvent.change(dialog.getByLabelText('Name'), { target: { value: name } });
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
};

const openDeletion = (store: ListedStore) => {
  fireEvent.click(openStore(store).getByRole('button', { name: 'Delete store' }));
  return within(screen.getByRole('alertdialog'));
};

describe('stores', () => {
  it('says what belongs there when there are none', async () => {
    stores = [];
    renderSection();

    expect(await screen.findByText(/No stores yet/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add a store' })).toBeTruthy();
  });

  it('says when the stores cannot be loaded and tries again', async () => {
    answerRead = () => apiError(401, 'UNAUTHENTICATED');
    vi.useFakeTimers();
    try {
      renderSection();
      await act(() => vi.advanceTimersByTimeAsync(20_000));
    } finally {
      vi.useRealTimers();
    }
    expect(screen.getByRole('alert').textContent).toContain('Could not load the stores');
    expect(screen.getByRole('button', { name: 'Add a store' })).toBeTruthy();

    answerRead = () => json(200, stores);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(aldi.name)).toBeTruthy();
  });

  it('refreshes when another member changes the stores', async () => {
    stores = [aldi];
    await renderLoaded();

    stores = [aldi, lidl];
    act(() => {
      FakeEventSource.instances.at(-1)?.emit('changed', JSON.stringify({ topic: 'stores' }));
    });

    expect(await screen.findByText(lidl.name)).toBeTruthy();
  });
});

describe('adding a store', () => {
  it('shows no field until the add row is tapped', async () => {
    await renderLoaded();
    expect(screen.queryByRole('textbox')).toBeNull();

    openAdding();

    expect(nameInput()).toBeTruthy();
  });

  it('closes on Cancel without saving', async () => {
    await renderLoaded();

    fireEvent.click(within(openAdding()).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(writes).toEqual([]);
  });

  it('cannot be dismissed while saving', async () => {
    const { promise, resolve } = Promise.withResolvers<Response>();
    answerWrite = () => promise;
    await renderLoaded();
    const dialog = openAdding();

    save('Netto');
    await waitFor(() => expect(writes).toHaveLength(1));
    fireEvent(dialog, new Event('cancel', { cancelable: true }));

    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(screen.getByRole('button', { name: 'Cancel' }).hasAttribute('disabled')).toBe(true);
    resolve(json(201, { ...lidl, name: 'Netto' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('lists the store and closes the sheet', async () => {
    stores = [aldi];
    answerWrite = () => {
      stores = [aldi, lidl];
      return json(201, lidl);
    };
    await renderLoaded();

    submitNew(' Lidl ');

    expect(await screen.findByText('Lidl')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText('Lidl was added')).toBeTruthy();
    expect(writes).toEqual(['POST /api/stores {"name":"Lidl"}']);
  });

  it('asks for a name instead of sending an empty one', async () => {
    await renderLoaded();

    submitNew('  ');

    expect((await screen.findByRole('alert')).textContent).toBe('Enter a name');
    expect(writes).toEqual([]);
  });

  it.each([
    ['STORE_NAME_TAKEN', 409, 'Another store already has this name'],
    ['INTERNAL_ERROR', 500, 'Not saved'],
  ])('keeps the typed name and explains %s', async (code, status, text) => {
    answerWrite = () => apiError(status, code);
    await renderLoaded();

    submitNew('Aldi');

    expect((await screen.findByRole('alert')).textContent).toContain(text);
    expect(screen.getByRole('dialog', { name: 'Add a store' })).toBeTruthy();
    expect(nameInput().value).toBe('Aldi');
  });
});

describe('renaming a store', () => {
  it('starts with the current name and saves the new one', async () => {
    answerWrite = () => {
      stores = [{ ...aldi, name: 'Aldi Nord' }, lidl];
      return json(200, stores[0]);
    };
    await renderLoaded();
    const dialog = openStore(aldi);
    expect(dialog.getByLabelText<HTMLInputElement>('Name').value).toBe('Aldi');

    submitRename(dialog, 'Aldi Nord');

    expect(await screen.findByText('Aldi was renamed to Aldi Nord')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(writes).toEqual([`PUT /api/stores/${aldi.id} {"name":"Aldi Nord"}`]);
  });

  it.each([
    ['as it was', aldi.name],
    ['with added spaces', ` ${aldi.name} `],
  ])('closes without saving or announcing when the name is left %s', async (_, name) => {
    await renderLoaded();

    submitRename(openStore(aldi), name);

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText(/was renamed/)).toBeNull();
    expect(writes).toEqual([]);
  });

  it('saves and announces a change of letter case', async () => {
    answerWrite = () => {
      stores = [{ ...aldi, name: 'ALDI' }, lidl];
      return json(200, stores[0]);
    };
    await renderLoaded();

    submitRename(openStore(aldi), 'ALDI');

    expect(await screen.findByText('Aldi was renamed to ALDI')).toBeTruthy();
    expect(writes).toEqual([`PUT /api/stores/${aldi.id} {"name":"ALDI"}`]);
  });

  it('keeps the typed name when someone else deleted the store', async () => {
    answerWrite = () => {
      stores = [lidl];
      return apiError(404, 'NOT_FOUND');
    };
    await renderLoaded();
    const dialog = openStore(aldi);

    submitRename(dialog, 'Aldi Nord');

    expect((await dialog.findByRole('alert')).textContent).toContain('This store was deleted');
    await waitFor(() => expect(screen.queryByRole('button', { name: aldi.name })).toBeNull());
    expect(dialog.getByLabelText<HTMLInputElement>('Name').value).toBe('Aldi Nord');

    fireEvent.click(dialog.getByRole('button', { name: 'Delete store' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Aldi was already deleted')).toBeTruthy();
  });
});

describe('deleting a store', () => {
  it('asks first and does nothing when cancelled', async () => {
    await renderLoaded();

    fireEvent.click(openDeletion(aldi).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(writes).toEqual([]);
  });

  it.each([
    [0, 'No products use this store.'],
    [1, '1 product uses this store. It will then have no store.'],
    [3, '3 products use this store. They will then have no store.'],
  ])('warns when %d products use the store', async (productCount, warning) => {
    stores = [{ ...aldi, productCount }];
    await renderLoaded();

    expect(openDeletion(aldi).getByText(warning)).toBeTruthy();
  });

  it('deletes the store after confirmation', async () => {
    answerWrite = () => {
      stores = [lidl];
      return new Response(null, { status: 204 });
    };
    await renderLoaded();

    fireEvent.click(openDeletion(aldi).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Aldi was deleted')).toBeTruthy();
    expect(screen.queryByText('Aldi')).toBeNull();
    expect(writes).toEqual([`DELETE /api/stores/${aldi.id}`]);
  });

  it('keeps the dialog open and says so when deleting fails', async () => {
    await renderLoaded();
    const dialog = openDeletion(aldi);

    fireEvent.click(dialog.getByRole('button', { name: 'Delete' }));

    expect((await dialog.findByRole('alert')).textContent).toContain('Not deleted');
  });
});
