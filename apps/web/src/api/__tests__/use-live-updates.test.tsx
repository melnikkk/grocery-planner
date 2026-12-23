import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, render, renderHook, screen } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionGate } from '../../auth/session-gate';
import { sessionQueryKey } from '../../auth/session-queries';
import { FakeEventSource } from '../../test-support/fake-event-source';
import { LiveUpdates } from '../live-updates';
import { retryDelayMs } from '../live-connection';
import { queryKeys } from '../query-keys';
import { useLiveUpdates } from '../use-live-updates';

const menuId = '6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

const Probe = ({ load }: { load: () => Promise<string> }) => {
  useQuery({ queryKey: queryKeys.topic('menus'), queryFn: load });
  return null;
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const latest = (): FakeEventSource => {
  const instance = FakeEventSource.instances.at(-1);
  if (instance === undefined) {
    throw new Error('No connection was opened');
  }
  return instance;
};

const setup = (strict = false) => {
  const queryClient = new QueryClient();
  const Wrapper = ({ children }: { children: ReactNode }) => {
    const tree = <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    return strict ? <StrictMode>{tree}</StrictMode> : tree;
  };
  return { queryClient, Wrapper };
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(1);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('retryDelayMs', () => {
  it('grows up to ten seconds with a random spread', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 20].map((attempt) => retryDelayMs(attempt, () => 1))).toEqual([
      500, 1000, 2000, 4000, 8000, 10_000, 10_000, 10_000,
    ]);
    expect(retryDelayMs(3, () => 0)).toBe(2000);
    expect(retryDelayMs(3, () => 0.5)).toBe(3000);
  });
});

describe('connection', () => {
  it('opens one connection to the events route and closes it on unmount', () => {
    const { Wrapper } = setup();

    const { unmount } = renderHook(useLiveUpdates, { wrapper: Wrapper });

    expect(FakeEventSource.open.map((source) => source.url)).toEqual(['/api/events']);
    unmount();
    expect(FakeEventSource.open).toHaveLength(0);
  });

  it('never keeps two live connections under StrictMode', () => {
    const { Wrapper } = setup(true);

    const { unmount } = renderHook(useLiveUpdates, { wrapper: Wrapper });

    expect(FakeEventSource.open).toHaveLength(1);
    unmount();
    expect(FakeEventSource.open).toHaveLength(0);
  });

  it('reconnects after failures with growing delays and resets after a success', async () => {
    const { Wrapper } = setup();
    renderHook(useLiveUpdates, { wrapper: Wrapper });

    await [500, 1000, 2000, 4000, 8000, 10_000, 10_000].reduce(async (previous, delay) => {
      await previous;
      const before = FakeEventSource.instances.length;
      latest().fail();
      expect(latest().closed).toBe(true);
      await advance(delay - 1);
      expect(FakeEventSource.instances).toHaveLength(before);
      await advance(1);
      expect(FakeEventSource.instances).toHaveLength(before + 1);
    }, Promise.resolve());

    latest().connect();
    latest().fail();
    await advance(500);
    expect(FakeEventSource.open).toHaveLength(1);
    expect(FakeEventSource.instances).toHaveLength(9);
  });

  it('reconnects when nothing arrives for 35 seconds, and any event resets the watchdog', async () => {
    const { Wrapper } = setup();
    renderHook(useLiveUpdates, { wrapper: Wrapper });
    const first = latest();
    first.connect();

    await advance(34_000);
    first.emit('ping', '{}');
    await advance(34_999);
    expect(first.closed).toBe(false);
    await advance(1);

    expect(first.closed).toBe(true);
    await advance(500);
    expect(FakeEventSource.open).toHaveLength(1);
    expect(latest()).not.toBe(first);
  });

  it('gives up on a connection that does not open within ten seconds', async () => {
    const { Wrapper } = setup();
    renderHook(useLiveUpdates, { wrapper: Wrapper });
    const stuck = latest();

    await advance(9_999);
    expect(stuck.closed).toBe(false);
    await advance(1);
    expect(stuck.closed).toBe(true);
    await advance(500);
    expect(FakeEventSource.open).toHaveLength(1);
  });

  it('reports a disconnection when the reconnect after returning to the foreground hangs', () => {
    const { Wrapper } = setup();
    const { result } = renderHook(useLiveUpdates, { wrapper: Wrapper });
    act(() => {
      latest().connect();
    });
    expect(result.current.connected).toBe(true);

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(result.current.connected).toBe(false);
  });

  it('reconnects at once when the app returns to the foreground or the browser is online', async () => {
    const { Wrapper } = setup();
    renderHook(useLiveUpdates, { wrapper: Wrapper });
    const first = latest();
    first.connect();

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(first.closed).toBe(true);
    expect(FakeEventSource.open).toHaveLength(1);

    const second = latest();
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(second.closed).toBe(true);
    expect(FakeEventSource.open).toHaveLength(1);
    expect(FakeEventSource.instances).toHaveLength(3);
  });
});

describe('changes', () => {
  it('invalidates the queries of the topic, narrowed to the menu for lists', () => {
    const { Wrapper, queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    renderHook(useLiveUpdates, { wrapper: Wrapper });
    latest().connect();

    latest().emit('changed', JSON.stringify({ topic: 'regular-items' }));
    latest().emit('changed', JSON.stringify({ topic: 'list', menuId }));

    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ['regular-items'],
      queryKeys.list(menuId),
    ]);
  });

  it('ignores invalid events and unknown topics', () => {
    const { Wrapper, queryClient } = setup();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    renderHook(useLiveUpdates, { wrapper: Wrapper });
    latest().connect();

    for (const data of [
      'not json',
      '{}',
      JSON.stringify({ topic: 'nonsense' }),
      JSON.stringify({ topic: 'list' }),
      JSON.stringify({ topic: 'list', menuId: 'nope' }),
      JSON.stringify(null),
    ]) {
      latest().emit('changed', data);
    }

    expect(invalidate).not.toHaveBeenCalled();
    expect(latest().closed).toBe(false);
  });
});

describe('refetching', () => {
  it('refetches on every connect, even a first load that is still in flight', async () => {
    const { Wrapper } = setup();
    const load = vi.fn(() => Promise.resolve('menus'));
    render(
      <Wrapper>
        <Probe load={load} />
        <LiveUpdates />
      </Wrapper>,
    );
    expect(load).toHaveBeenCalledTimes(1);

    latest().connect();
    await advance(0);
    expect(load).toHaveBeenCalledTimes(2);

    latest().fail();
    await advance(500);
    latest().connect();
    await advance(0);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('refetches data that was already loaded when the first connect succeeds', async () => {
    const { Wrapper } = setup();
    const load = vi.fn(() => Promise.resolve('menus'));
    render(
      <Wrapper>
        <Probe load={load} />
        <LiveUpdates />
      </Wrapper>,
    );
    await advance(0);

    latest().connect();
    await advance(0);

    expect(load).toHaveBeenCalledTimes(2);
  });

  it('checks the session after a failed connection', async () => {
    const { Wrapper, queryClient } = setup();
    const checkSession = vi.fn(() => Promise.resolve('member'));
    await queryClient.prefetchQuery({ queryKey: sessionQueryKey, queryFn: checkSession });
    render(
      <Wrapper>
        <Probe load={() => Promise.resolve('menus')} />
        <LiveUpdates />
      </Wrapper>,
    );
    checkSession.mockClear();

    latest().fail();
    await advance(0);

    expect(checkSession).toHaveBeenCalledTimes(1);
  });
});

describe('the reconnecting notice', () => {
  it('appears only after a second without a connection and disappears when connected', async () => {
    const { Wrapper } = setup();
    render(
      <Wrapper>
        <LiveUpdates />
      </Wrapper>,
    );

    await advance(999);
    expect(screen.queryByText('Reconnecting…')).toBeNull();
    await advance(1);
    expect(screen.getByRole('status').textContent).toBe('Reconnecting…');
    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite');

    act(() => {
      latest().connect();
    });
    expect(screen.queryByText('Reconnecting…')).toBeNull();
    act(() => {
      latest().fail();
    });
    await advance(999);
    expect(screen.queryByText('Reconnecting…')).toBeNull();
  });
});

const renderGate = async (answers: Array<() => Response | Promise<Response>>) => {
  const queue = [...answers];
  vi.stubGlobal('fetch', async (input: string) => {
    if (input.endsWith('/api/me')) {
      const answer = queue.length > 1 ? queue.shift() : queue[0];
      return answer?.() ?? json(500, {});
    }
    return json(500, {});
  });
  const { Wrapper } = setup();
  render(
    <Wrapper>
      <SessionGate>
        <LiveUpdates />
        <p>The page</p>
      </SessionGate>
    </Wrapper>,
  );
  await advance(0);
  expect(screen.getByText('The page')).toBeTruthy();
};

describe('with the session gate', () => {
  const meBody = {
    user: { id: '3f9d7c1e-3c33-4b8b-8f0a-0d1c2b3a4e5f', email: 'a@example.com', displayName: 'A' },
    household: { id: menuId, name: 'Home', timeZone: 'UTC' },
    members: [],
  };

  it('shows the sign-in screen when the session is gone after a failed connection', async () => {
    await renderGate([
      () => json(200, meBody),
      () => json(401, { error: { code: 'UNAUTHENTICATED', message: 'x', details: {} } }),
    ]);

    latest().fail();
    await advance(0);

    expect(screen.queryByText('The page')).toBeNull();
    expect(FakeEventSource.open).toHaveLength(0);
  });

  it('shows the not-a-member screen when membership was removed', async () => {
    await renderGate([
      () => json(200, meBody),
      () => json(403, { error: { code: 'NOT_A_MEMBER', message: 'x', details: {} } }),
    ]);

    latest().fail();
    await advance(0);

    expect(
      screen.getByRole('heading', { name: 'You are not a member of a household' }),
    ).toBeTruthy();
  });

  it('keeps the page and keeps retrying during an outage', async () => {
    await renderGate([() => json(200, meBody), () => Promise.reject(new TypeError('offline'))]);

    latest().fail();
    await advance(0);

    expect(screen.getByText('The page')).toBeTruthy();
    expect(screen.queryByText('Cannot reach the server')).toBeNull();
    await advance(500);
    expect(FakeEventSource.open).toHaveLength(1);
  });
});
