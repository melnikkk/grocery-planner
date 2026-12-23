import { healthResponseSchema } from '@grocery-planner/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../api-client-error';
import { apiRequest } from '../client';

const json = (body: unknown, init: ResponseInit = {}): Response =>
  new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'req-1' },
    ...init,
  });

const stubFetch = (implementation: typeof fetch) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(implementation);

const neverAnswers: typeof fetch = (_input, init) =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
  });

const stallingBody = (signal: AbortSignal | null | undefined): Response =>
  new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"status":'));
        signal?.addEventListener('abort', () => controller.error(signal.reason));
      },
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );

const brokenBody = (): Response =>
  new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"status":'));
        controller.error(new TypeError('network error'));
      },
    }),
    { status: 200 },
  );

const failure = async (promise: Promise<unknown>): Promise<ApiClientError> => {
  const error = await promise.catch((caught: unknown) => caught);
  if (!(error instanceof ApiClientError)) {
    throw new Error('Expected an ApiClientError');
  }
  return error;
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('apiRequest', () => {
  it('returns the response parsed by the schema', async () => {
    const fetchSpy = stubFetch(() => Promise.resolve(json({ status: 'ok' })));

    await expect(apiRequest({ schema: healthResponseSchema, path: '/health' })).resolves.toEqual({
      status: 'ok',
    });
    expect(fetchSpy.mock.calls[0]?.[0]).toBe('/api/health');
  });

  it('sends a JSON content type and body on writes', async () => {
    const fetchSpy = stubFetch(() => Promise.resolve(json({ status: 'ok' })));

    await apiRequest({
      schema: healthResponseSchema,
      path: '/things',
      method: 'POST',
      body: { a: 1 },
    });

    const init = fetchSpy.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
    expect(init?.body).toBe('{"a":1}');
  });

  it('sends a JSON content type on writes without a body', async () => {
    const fetchSpy = stubFetch(() => Promise.resolve(json({ status: 'ok' })));

    await apiRequest({ schema: healthResponseSchema, path: '/things/1', method: 'DELETE' });

    const headers = new Headers(fetchSpy.mock.calls[0]?.[1]?.headers);
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('turns a network failure into NETWORK_ERROR', async () => {
    stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    const error = await failure(apiRequest({ schema: healthResponseSchema, path: '/health' }));

    expect(error).toMatchObject({ code: 'NETWORK_ERROR', status: undefined });
  });

  it('turns a slow answer into TIMEOUT', async () => {
    stubFetch(neverAnswers);

    const error = await failure(
      apiRequest({ schema: healthResponseSchema, path: '/health', timeoutMs: 20 }),
    );

    expect(error.code).toBe('TIMEOUT');
  });

  it('turns a timeout while the body is being read into TIMEOUT', async () => {
    stubFetch((_input, init) => Promise.resolve(stallingBody(init?.signal)));

    const error = await failure(
      apiRequest({ schema: healthResponseSchema, path: '/health', timeoutMs: 20 }),
    );

    expect(error.code).toBe('TIMEOUT');
  });

  it('turns a cancel while the body is being read into ABORTED', async () => {
    stubFetch((_input, init) => Promise.resolve(stallingBody(init?.signal)));
    const controller = new AbortController();

    const pending = failure(
      apiRequest({ schema: healthResponseSchema, path: '/health', signal: controller.signal }),
    );
    setTimeout(() => controller.abort(), 10);

    expect((await pending).code).toBe('ABORTED');
  });

  it('turns a connection lost mid-body into NETWORK_ERROR', async () => {
    stubFetch(() => Promise.resolve(brokenBody()));

    const error = await failure(apiRequest({ schema: healthResponseSchema, path: '/health' }));

    expect(error).toMatchObject({ code: 'NETWORK_ERROR', status: undefined });
  });

  it('turns a cancelled request into ABORTED', async () => {
    stubFetch(neverAnswers);
    const controller = new AbortController();

    const pending = failure(
      apiRequest({ schema: healthResponseSchema, path: '/health', signal: controller.signal }),
    );
    controller.abort();

    expect((await pending).code).toBe('ABORTED');
  });

  it('keeps code, status and request id from an error in the shared shape', async () => {
    stubFetch(() =>
      Promise.resolve(
        json(
          { error: { code: 'PRODUCT_IN_USE', message: 'Product is in use', details: {} } },
          { status: 409 },
        ),
      ),
    );

    const error = await failure(apiRequest({ schema: healthResponseSchema, path: '/products/1' }));

    expect(error).toMatchObject({
      code: 'PRODUCT_IN_USE',
      message: 'Product is in use',
      status: 409,
      requestId: 'req-1',
    });
  });

  it('turns an HTTP error in another shape into HTTP_ERROR', async () => {
    stubFetch(() =>
      Promise.resolve(
        new Response('<html>Bad gateway</html>', {
          status: 502,
          headers: { 'Content-Type': 'text/html' },
        }),
      ),
    );

    const error = await failure(apiRequest({ schema: healthResponseSchema, path: '/health' }));

    expect(error).toMatchObject({ code: 'HTTP_ERROR', status: 502, requestId: undefined });
  });

  it.each([
    ['a body that does not match the schema', () => json({ status: 'broken' })],
    ['a body that is not JSON', () => new Response('<html></html>', { status: 200 })],
  ])('turns %s into INVALID_RESPONSE', async (_name, respond) => {
    stubFetch(() => Promise.resolve(respond()));

    const error = await failure(apiRequest({ schema: healthResponseSchema, path: '/health' }));

    expect(error).toMatchObject({ code: 'INVALID_RESPONSE', status: 200 });
  });
});
