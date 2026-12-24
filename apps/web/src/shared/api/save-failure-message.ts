import { ApiClientError } from './api-client-error';

export const saveFailureMessage = (
  error: unknown,
  messagesByCode: Readonly<Record<string, string>>,
): string =>
  (error instanceof ApiClientError ? messagesByCode[error.code] : undefined) ??
  'Not saved. Check your connection and try again.';
