import { ApiClientError } from './api-client-error';

// An address that is not an ID is answered with 400, an unknown ID with 404.
export const isMissingRecord = (error: unknown): boolean =>
  error instanceof ApiClientError && (error.status === 404 || error.status === 400);

export const retryUnlessMissing = (failures: number, error: Error): boolean =>
  !isMissingRecord(error) && failures < 3;
