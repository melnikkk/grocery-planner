import { apiErrorSchema } from '@grocery-planner/shared';
import type { z } from 'zod';
import { ApiClientError } from './api-client-error';

const defaultTimeoutMs = 10_000;

interface ApiRequestOptions<Schema extends z.ZodType> {
  schema: Schema;
  path: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const failedToReach = (
  error: unknown,
  timeout: AbortSignal,
  caller?: AbortSignal,
): ApiClientError => {
  if (caller?.aborted) {
    return new ApiClientError({
      code: 'ABORTED',
      message: 'The request was cancelled',
      cause: error,
    });
  }
  if (timeout.aborted) {
    return new ApiClientError({
      code: 'TIMEOUT',
      message: 'The server took too long to answer',
      cause: error,
    });
  }
  return new ApiClientError({
    code: 'NETWORK_ERROR',
    message: 'Could not reach the server',
    cause: error,
  });
};

export const apiRequest = async <Schema extends z.ZodType>({
  schema,
  path,
  method = 'GET',
  body,
  signal,
  timeoutMs = defaultTimeoutMs,
}: ApiRequestOptions<Schema>): Promise<z.output<Schema>> => {
  const timeout = AbortSignal.timeout(timeoutMs);
  const headers = new Headers({ Accept: 'application/json' });
  if (method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    throw failedToReach(error, timeout, signal);
  }

  const requestId = response.headers.get('X-Request-Id') ?? undefined;
  let text: string;
  try {
    text = await response.text();
  } catch (error) {
    throw failedToReach(error, timeout, signal);
  }
  const payload = parseJson(text);

  if (!response.ok) {
    const apiError = apiErrorSchema.safeParse(payload);
    throw new ApiClientError(
      apiError.success
        ? {
            code: apiError.data.error.code,
            message: apiError.data.error.message,
            details: apiError.data.error.details,
            status: response.status,
            requestId,
          }
        : {
            code: 'HTTP_ERROR',
            message: `The server answered with status ${response.status}`,
            status: response.status,
            requestId,
          },
    );
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiClientError({
      code: 'INVALID_RESPONSE',
      message: 'The server sent an unexpected response',
      status: response.status,
      requestId,
      cause: parsed.error,
    });
  }
  return parsed.data;
};
