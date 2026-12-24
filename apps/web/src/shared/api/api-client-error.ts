interface ApiClientErrorOptions {
  code: string;
  message: string;
  status?: number;
  requestId?: string;
  cause?: unknown;
}

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number | undefined;
  readonly requestId: string | undefined;

  constructor({ code, message, status, requestId, cause }: ApiClientErrorOptions) {
    super(message, { cause });
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.requestId = requestId;
  }
}
