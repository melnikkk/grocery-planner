import {
  QueryClientProvider,
  useMutation,
  useQuery,
  type QueryClient,
} from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../api/client';
import { createQueryClient } from '../../app/query-client';
import { HouseholdPage } from '../../features/household/household-page';
import { navigateTo } from '../navigate';
import { SessionGate } from '../session-gate';
import { z } from 'zod';

const me = {
  user: {
    id: '3f9d7c1e-3c33-4b8b-8f0a-0d1c2b3a4e5f',
    email: 'ana@example.com',
    displayName: 'Ana',
  },
  household: {
    id: '6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
    name: 'Alder household',
    timeZone: 'UTC',
  },
  members: [],
};

interface RecordedCall {
  method: string;
  path: string;
  headers: Headers;
  body: string;
}

type Handler = (call: RecordedCall) => Response | Promise<Response>;

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const apiError = (status: number, code: string): Response =>
  json(status, { error: { code, message: 'Message', details: {} } });

vi.mock('../navigate', () => ({ navigateTo: vi.fn() }));

const calls: Array<RecordedCall> = [];
let handlers: Record<string, Handler> = {};

beforeEach(() => {
  calls.length = 0;
  handlers = {};
  window.history.replaceState(null, '', '/');
  vi.stubGlobal('fetch', async (input: Request | string | URL, init?: RequestInit) => {
    const request =
      input instanceof Request
        ? input
        : new Request(new URL(String(input), window.location.href), init);
    const call: RecordedCall = {
      method: request.method,
      path: new URL(request.url).pathname,
      headers: request.headers,
      body: await request.text(),
    };
    calls.push(call);
    const handler = handlers[`${call.method} ${call.path}`];
    if (handler === undefined) {
      return apiError(500, 'UNHANDLED');
    }
    return handler(call);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const renderGate = (client: QueryClient = createQueryClient()) => {
  render(
    <QueryClientProvider client={client}>
      <SessionGate>
        <HouseholdPage />
      </SessionGate>
    </QueryClientProvider>,
  );
  return client;
};

const signedInHandlers = (): void => {
  handlers['GET /api/me'] = () => json(200, me);
};

const Stores = () => {
  useQuery({
    queryKey: ['stores'],
    queryFn: ({ signal }) => apiRequest({ path: '/stores', schema: z.unknown(), signal }),
    retry: false,
  });
  return <p>Stores</p>;
};

const AddStore = () => {
  const addStore = useMutation({
    mutationFn: () =>
      apiRequest({ path: '/stores', method: 'POST', body: {}, schema: z.unknown() }),
  });
  return (
    <button type="button" onClick={() => addStore.mutate()}>
      Add store
    </button>
  );
};

const renderWithStores = (client: QueryClient): void => {
  render(
    <QueryClientProvider client={client}>
      <SessionGate>
        <Stores />
      </SessionGate>
    </QueryClientProvider>,
  );
};

describe('SessionGate', () => {
  it('shows a loading state, then the app for a signed-in member', async () => {
    signedInHandlers();
    renderGate();

    expect(screen.getByRole('status').textContent).toContain('Loading');
    expect(await screen.findByRole('heading', { name: 'Household' })).toBeTruthy();
    expect(screen.getByText('Ana')).toBeTruthy();
  });

  it('shows the sign-in screen when signed out, with no demo button unless the server allows it', async () => {
    handlers['GET /api/me'] = () => apiError(401, 'UNAUTHENTICATED');
    handlers['GET /api/sign-in-options'] = () => json(200, { demoSignIn: false });
    renderGate();

    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeTruthy();
    await waitFor(() => {
      expect(calls.some((call) => call.path === '/api/sign-in-options')).toBe(true);
    });
    expect(screen.queryByRole('button', { name: 'Continue as demo user' })).toBeNull();
  });

  it('offers the demo button in test mode and signs in with it', async () => {
    let signedIn = false;
    handlers['GET /api/me'] = () => (signedIn ? json(200, me) : apiError(401, 'UNAUTHENTICATED'));
    handlers['GET /api/sign-in-options'] = () => json(200, { demoSignIn: true });
    handlers['POST /api/auth/sign-in/email'] = () => {
      signedIn = true;
      return json(200, { user: {}, redirect: false });
    };
    renderGate();

    fireEvent.click(await screen.findByRole('button', { name: 'Continue as demo user' }));

    expect(await screen.findByRole('heading', { name: 'Household' })).toBeTruthy();
    const attempt = calls.find((call) => call.path === '/api/auth/sign-in/email');
    expect(JSON.parse(attempt?.body ?? '{}')).toEqual({
      email: 'ana@example.com',
      password: 'demo-password',
    });
    expect(attempt?.headers.get('content-type')).toContain('application/json');
  });

  it('says so when the demo user is no longer a member', async () => {
    handlers['GET /api/me'] = () => apiError(401, 'UNAUTHENTICATED');
    handlers['GET /api/sign-in-options'] = () => json(200, { demoSignIn: true });
    handlers['POST /api/auth/sign-in/email'] = () => apiError(403, 'not_a_member');
    renderGate();

    fireEvent.click(await screen.findByRole('button', { name: 'Continue as demo user' }));

    expect((await screen.findByRole('alert')).textContent).toContain('has not been added');
  });

  it('starts Google sign-in, returning to the same page, and goes to Google', async () => {
    handlers['GET /api/me'] = () => apiError(401, 'UNAUTHENTICATED');
    handlers['GET /api/sign-in-options'] = () => json(200, { demoSignIn: false });
    handlers['POST /api/auth/sign-in/social'] = () =>
      json(200, { url: 'https://accounts.google.com/o/oauth2/v2/auth?state=abc', redirect: true });
    window.history.replaceState(null, '', '/recipes');
    renderGate();

    fireEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }));

    await waitFor(() => {
      expect(navigateTo).toHaveBeenCalledWith(
        new URL('https://accounts.google.com/o/oauth2/v2/auth?state=abc'),
      );
    });
    const start = calls.find((call) => call.path === '/api/auth/sign-in/social');
    expect(JSON.parse(start?.body ?? '{}')).toEqual({
      provider: 'google',
      callbackURL: '/recipes',
      errorCallbackURL: '/',
    });
    expect(start?.headers.get('content-type')).toContain('application/json');
  });

  it.each([
    ['an address that is not Google', json(200, { url: 'https://evil.example/login' })],
    ['a refusal', apiError(403, 'INVALID_ORIGIN')],
    ['a server error', apiError(500, 'AUTH_ERROR')],
  ])('does not leave the page when Google sign-in starts with %s', async (_name, response) => {
    handlers['GET /api/me'] = () => apiError(401, 'UNAUTHENTICATED');
    handlers['GET /api/sign-in-options'] = () => json(200, { demoSignIn: false });
    handlers['POST /api/auth/sign-in/social'] = () => response.clone();
    renderGate();

    fireEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }));

    expect((await screen.findByRole('alert')).textContent).toContain('not available');
    expect(navigateTo).not.toHaveBeenCalled();
  });

  it.each([
    ['not_a_member', 'has not been added to a household'],
    ['email_not_verified', 'has not verified'],
    ['something_else', 'did not work'],
  ])('explains the refusal %s and removes it from the address bar', async (code, text) => {
    handlers['GET /api/me'] = () => apiError(401, 'UNAUTHENTICATED');
    handlers['GET /api/sign-in-options'] = () => json(200, { demoSignIn: false });
    window.history.replaceState(null, '', `/?error=${code}&error_description=Whatever`);
    renderGate();

    expect((await screen.findByRole('alert')).textContent).toContain(text);
    expect(window.location.search).toBe('');
  });

  it('tells a signed-in non-member, offers to sign out, and clears cached data when they do', async () => {
    handlers['GET /api/me'] = () => apiError(403, 'NOT_A_MEMBER');
    handlers['GET /api/sign-in-options'] = () => json(200, { demoSignIn: false });
    handlers['POST /api/auth/sign-out'] = () => {
      handlers['GET /api/me'] = () => apiError(401, 'UNAUTHENTICATED');
      return json(200, { success: true });
    };
    const client = createQueryClient();
    client.setQueryData(['household-data'], { secret: true });
    renderGate(client);

    expect(
      await screen.findByRole('heading', { name: 'You are not a member of a household' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeTruthy();
    expect(client.getQueryData(['household-data'])).toBeUndefined();
    const signOut = calls.find((call) => call.path === '/api/auth/sign-out');
    expect(signOut?.headers.get('content-type')).toContain('application/json');
  });

  it('shows an unreachable-server state with a retry, not the sign-in screen', async () => {
    let reachable = false;
    handlers['GET /api/me'] = () => {
      if (!reachable) {
        throw new TypeError('Failed to fetch');
      }
      return json(200, me);
    };
    renderGate();

    expect(await screen.findByRole('heading', { name: 'Cannot reach the server' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
    reachable = true;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Household' })).toBeTruthy();
  });

  it.each([500, 503])('treats a %s answer as an unreachable server', async (status) => {
    handlers['GET /api/me'] = () => apiError(status, 'INTERNAL_ERROR');
    renderGate();

    expect(await screen.findByRole('heading', { name: 'Cannot reach the server' })).toBeTruthy();
  });

  it('signs out from the household tab and clears every cached query', async () => {
    signedInHandlers();
    handlers['POST /api/auth/sign-out'] = () => {
      handlers['GET /api/me'] = () => apiError(401, 'UNAUTHENTICATED');
      return json(200, { success: true });
    };
    handlers['GET /api/sign-in-options'] = () => json(200, { demoSignIn: false });
    const client = createQueryClient();
    client.setQueryData(['stores'], [{ name: 'Market' }]);
    renderGate(client);

    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeTruthy();
    expect(client.getQueryData(['stores'])).toBeUndefined();
    expect(client.getQueryData(['session'])).toEqual({ kind: 'signed-out' });
  });

  it('stays signed in and says so when signing out fails', async () => {
    signedInHandlers();
    handlers['POST /api/auth/sign-out'] = () => apiError(500, 'AUTH_ERROR');
    renderGate();

    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Could not sign out');
    expect(screen.getByRole('heading', { name: 'Household' })).toBeTruthy();
  });

  it('returns to sign-in and clears cached data when a query answers 401', async () => {
    signedInHandlers();
    handlers['GET /api/sign-in-options'] = () => json(200, { demoSignIn: false });
    handlers['GET /api/stores'] = () => {
      handlers['GET /api/me'] = () => apiError(401, 'UNAUTHENTICATED');
      return apiError(401, 'UNAUTHENTICATED');
    };
    const client = createQueryClient();
    client.setQueryData(['recipes'], [{ name: 'Soup' }]);
    renderWithStores(client);

    expect(await screen.findByText('Stores')).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeTruthy();
    expect(client.getQueryData(['recipes'])).toBeUndefined();
    expect(client.getQueryCache().find({ queryKey: ['stores'] })).toBeUndefined();
  });

  it('shows the not-a-member screen and clears cached data when a query answers 403 NOT_A_MEMBER', async () => {
    signedInHandlers();
    handlers['GET /api/stores'] = () => {
      handlers['GET /api/me'] = () => apiError(403, 'NOT_A_MEMBER');
      return apiError(403, 'NOT_A_MEMBER');
    };
    const client = createQueryClient();
    client.setQueryData(['recipes'], [{ name: 'Soup' }]);
    renderWithStores(client);

    expect(
      await screen.findByRole('heading', { name: 'You are not a member of a household' }),
    ).toBeTruthy();
    expect(screen.queryByText('Stores')).toBeNull();
    expect(client.getQueryData(['recipes'])).toBeUndefined();
    expect(client.getQueryCache().find({ queryKey: ['stores'] })).toBeUndefined();
    expect(client.getQueryData(['session'])).toEqual({ kind: 'not-a-member' });
  });

  it.each([
    ['401', 401, 'UNAUTHENTICATED', 'Continue with Google'],
    ['403 NOT_A_MEMBER', 403, 'NOT_A_MEMBER', 'You are not a member of a household'],
  ])(
    'refreshes the session and clears cached data when a mutation answers %s',
    async (_name, status, code, expectedScreen) => {
      signedInHandlers();
      handlers['GET /api/sign-in-options'] = () => json(200, { demoSignIn: false });
      handlers['POST /api/stores'] = () => {
        handlers['GET /api/me'] = () => apiError(status, code);
        return apiError(status, code);
      };
      const client = createQueryClient();
      client.setQueryData(['recipes'], [{ name: 'Soup' }]);
      render(
        <QueryClientProvider client={client}>
          <SessionGate>
            <AddStore />
          </SessionGate>
        </QueryClientProvider>,
      );

      fireEvent.click(await screen.findByRole('button', { name: 'Add store' }));

      expect(await screen.findByText(expectedScreen)).toBeTruthy();
      expect(client.getQueryData(['recipes'])).toBeUndefined();
    },
  );

  it('does not refresh the session for other 403 answers or other mutation errors', async () => {
    signedInHandlers();
    handlers['POST /api/stores'] = () => apiError(403, 'FORBIDDEN');
    const client = createQueryClient();
    client.setQueryData(['recipes'], [{ name: 'Soup' }]);
    render(
      <QueryClientProvider client={client}>
        <SessionGate>
          <AddStore />
        </SessionGate>
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Add store' }));

    await waitFor(() => {
      expect(calls.some((call) => call.method === 'POST' && call.path === '/api/stores')).toBe(
        true,
      );
    });
    expect(calls.filter((call) => call.path === '/api/me')).toHaveLength(1);
    expect(client.getQueryData(['recipes'])).toEqual([{ name: 'Soup' }]);
  });

  it('does not loop when the session query itself is refused', async () => {
    handlers['GET /api/me'] = () => apiError(403, 'NOT_A_MEMBER');
    renderGate();

    expect(
      await screen.findByRole('heading', { name: 'You are not a member of a household' }),
    ).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(calls.filter((call) => call.path === '/api/me')).toHaveLength(1);
  });
});
