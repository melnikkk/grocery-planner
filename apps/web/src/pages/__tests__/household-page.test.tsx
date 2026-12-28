import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeResponse, Member } from '@grocery-planner/shared';
import { LiveUpdates } from '@/shared/api/live-updates';
import { createQueryClient } from '@/app/query-client';
import { SessionGate } from '@/auth/session-gate';
import { ThemeProvider } from '@/app/theme-provider';
import { apiError, json } from '@/test-support/api-responses';
import { FakeEventSource } from '@/test-support/fake-event-source';
import { HouseholdPage } from '../household-page';

const ana: Member = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'ana@example.com',
  displayName: 'Ana Alder',
};
const ben: Member = {
  id: '22222222-2222-4222-8222-222222222222',
  email: 'ben@example.com',
  displayName: 'ben@example.com',
};
const cam: Member = {
  id: '33333333-3333-4333-8333-333333333333',
  email: 'cam@example.com',
  displayName: 'cam@example.com',
};

let members: Array<Member> = [];
let writes: Array<{ method: string; path: string; body: string }> = [];
let answerWrite: () => Response | Promise<Response>;

const me = (): MeResponse => ({
  user: {
    id: '3f9d7c1e-3c33-4b8b-8f0a-0d1c2b3a4e5f',
    email: ana.email,
    displayName: ana.displayName,
  },
  household: {
    id: '6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
    name: 'Alder household',
    timeZone: 'UTC',
  },
  members,
});

beforeEach(() => {
  members = [ana, ben];
  writes = [];
  answerWrite = () => apiError(500, 'UNHANDLED');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method === 'GET') {
      return json(200, me());
    }
    writes.push({ method: init.method ?? '', path, body: await new Response(init.body).text() });
    return answerWrite();
  });
});

afterEach(() => {
  onlineManager.setOnline(true);
});

const renderPage = async (): Promise<void> => {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <SessionGate>
        <LiveUpdates />
        <MemoryRouter>
          <ThemeProvider>
            <HouseholdPage />
          </ThemeProvider>
        </MemoryRouter>
      </SessionGate>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1, name: 'Alder household' });
};

const emailInput = () => screen.getByLabelText<HTMLInputElement>('Email');

const openAdding = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Add a person' }));
};

const submitEmail = (email: string): void => {
  openAdding();
  fireEvent.change(emailInput(), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
};

const openMember = (name: string): HTMLElement => {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
  return screen.getByRole('dialog');
};

const openRemoval = (name: string): HTMLElement => {
  const sheet = openMember(name);
  fireEvent.click(within(sheet).getByRole('button', { name: /^(Remove from|Leave) household$/ }));
  return screen.getByRole('alertdialog');
};

const confirmRemoval = (dialog: HTMLElement): void => {
  fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
};

describe('the household page', () => {
  it('says who is signed in, links back to the menus and has its own title', async () => {
    await renderPage();

    const account = screen.getByRole('heading', { name: 'Account' }).closest('section');
    expect(account?.textContent).toContain('Signed in as Ana Alderana@example.com');
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to menus' }).getAttribute('href')).toBe('/menus');
    expect(screen.getByRole('link', { name: 'Allergies and dislikes' }).getAttribute('href')).toBe(
      '/household/restrictions',
    );
    expect(document.title).toBe('Household | Grocery Planner');
  });
});

describe('members', () => {
  it('shows every member, with the email when there is no name yet', async () => {
    await renderPage();

    expect(screen.getByRole('heading', { name: 'People' })).toBeTruthy();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Ana Alder (you)ana@example.com',
      'ben@example.com',
    ]);
  });

  it('shows the last member as text, which cannot be removed', async () => {
    members = [ana];
    await renderPage();

    expect(screen.getByRole('listitem').textContent).toBe('Ana Alder (you)ana@example.com');
    expect(within(screen.getByRole('list')).queryByRole('button')).toBeNull();
    expect(screen.getByText('The last member cannot be removed.')).toBeTruthy();
  });

  it('refreshes when another member changes the household', async () => {
    await renderPage();
    const source = FakeEventSource.instances.at(-1);
    await act(async () => {
      source?.connect();
      await Promise.resolve();
    });

    members = [ana, ben, cam];
    act(() => {
      source?.emit('changed', JSON.stringify({ topic: 'household' }));
    });

    expect(await screen.findByText(cam.email)).toBeTruthy();
  });
});

describe('adding a person', () => {
  it('shows no field until the add row is tapped', async () => {
    await renderPage();
    expect(screen.queryByRole('textbox')).toBeNull();

    openAdding();

    const dialog = screen.getByRole('dialog', { name: 'Add a person' });
    expect(dialog.textContent).toContain('They sign in with the Google account');
    expect(emailInput()).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(writes).toEqual([]);
  });

  it('sends the clean email, lists the person and closes the sheet', async () => {
    answerWrite = () => {
      members = [ana, ben, cam];
      return json(201, cam);
    };
    await renderPage();

    submitEmail('Cam@Example.com');

    expect(await screen.findByText(cam.email)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('cam@example.com was added').tagName).toBe('OUTPUT');
    expect(writes).toEqual([
      { method: 'POST', path: '/api/members', body: '{"email":"cam@example.com"}' },
    ]);
  });

  it.each(['', 'not-an-email'])('asks for a valid email instead of sending %j', async (email) => {
    await renderPage();

    submitEmail(email);

    expect((await screen.findByRole('alert')).textContent).toBe('Enter a valid email address');
    expect(emailInput().getAttribute('aria-invalid')).toBe('true');
    expect(emailInput().value).toBe(email);
    expect(writes).toEqual([]);
  });

  it.each([
    ['EMAIL_ALREADY_USED', 409, 'already belongs to a member'],
    ['INTERNAL_ERROR', 500, 'Not saved'],
  ])('keeps the typed email and explains %s', async (code, status, text) => {
    answerWrite = () => apiError(status, code);
    await renderPage();

    submitEmail('cam@example.com');

    expect((await screen.findByRole('alert')).textContent).toContain(text);
    expect(screen.getByRole('dialog', { name: 'Add a person' })).toBeTruthy();
    expect(emailInput().value).toBe('cam@example.com');
  });

  it('fails visibly instead of waiting when the browser is offline', async () => {
    answerWrite = () => Promise.reject(new TypeError('Failed to fetch'));
    await renderPage();
    onlineManager.setOnline(false);

    submitEmail('cam@example.com');

    expect((await screen.findByRole('alert')).textContent).toContain('Not saved');
  });
});

describe('removing a person', () => {
  it.each([
    [ben.displayName, ben.displayName, 'Remove from household'],
    [ana.displayName, 'Ana Alderana@example.com', 'Leave household'],
  ])('opens a sheet for %s first', async (name, text, action) => {
    await renderPage();

    const sheet = openMember(name);

    expect(screen.getByRole('dialog', { name })).toBe(sheet);
    expect(sheet.textContent).toBe(`${text}${action}Cancel`);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(writes).toEqual([]);
  });

  it('asks first and does nothing when cancelled', async () => {
    await renderPage();

    const dialog = openRemoval(ben.displayName);
    expect(dialog.textContent).toContain('Remove ben@example.com?');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(writes).toEqual([]);
  });

  it('removes the person after confirmation', async () => {
    answerWrite = () => {
      members = [ana];
      return new Response(null, { status: 204 });
    };
    await renderPage();

    confirmRemoval(openRemoval(ben.displayName));

    await waitFor(() => expect(screen.queryByText(ben.email)).toBeNull());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(await screen.findByText('ben@example.com was removed')).toBeTruthy();
    expect(writes.map(({ method, path }) => `${method} ${path}`)).toEqual([
      `DELETE /api/members/${ben.id}`,
    ]);
  });

  it('keeps the dialog open and says so when removing fails', async () => {
    await renderPage();

    confirmRemoval(openRemoval(ben.displayName));

    expect((await screen.findByRole('alert')).textContent).toContain('Not removed');
    expect(screen.getByRole('alertdialog')).toBeTruthy();
  });

  it('closes the dialog when someone else already removed the person', async () => {
    members = [ana, ben, cam];
    answerWrite = () => {
      members = [ana, cam];
      return apiError(404, 'NOT_FOUND');
    };
    await renderPage();

    confirmRemoval(openRemoval(ben.displayName));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.queryByText(ben.email)).toBeNull();
    openRemoval(cam.displayName);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks about leaving when you pick yourself', async () => {
    await renderPage();

    const dialog = openRemoval(ana.displayName);

    expect(within(dialog).getByRole('heading').textContent).toBe('Leave Alder household?');
    expect(dialog.textContent).toContain(
      'You will be signed out and no longer see its menus, recipes or lists. Your allergies and dislikes will be removed. Another member can add you again later.',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Leave' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'You have not left. Check your connection and try again.',
    );
    expect(writes.map(({ method, path }) => `${method} ${path}`)).toEqual([
      `DELETE /api/members/${ana.id}`,
    ]);
  });
});
