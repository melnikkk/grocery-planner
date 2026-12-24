import type { ErrorRequestHandler, RequestHandler } from 'express';
import { z } from 'zod';
import type { ApiError } from '@grocery-planner/shared';
import { DomainError, type DomainErrorKind } from '../domain-error';
import type { Logger } from '../logger';

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export const validate = <Schema extends z.ZodType>(
  schema: Schema,
  value: unknown,
): z.output<Schema> => {
  const result = schema.safeParse(value);
  if (result.success) {
    return result.data;
  }
  throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid', {
    issues: result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  });
};

const errorBody = (
  code: string,
  message: string,
  details: Record<string, unknown> = {},
): ApiError => ({ error: { code, message, details } });

const statusOfKind: Record<DomainErrorKind, number> = { 'not-found': 404, conflict: 409 };

const bodyParserErrorSchema = z.object({ type: z.string(), status: z.number() });

const toAppError = (error: unknown): AppError | undefined => {
  if (error instanceof AppError) {
    return error;
  }
  if (error instanceof DomainError) {
    return new AppError(statusOfKind[error.kind], error.code, error.message, error.details);
  }
  if (error instanceof URIError) {
    return new AppError(400, 'BAD_REQUEST', 'The request path is not valid');
  }
  const parsed = bodyParserErrorSchema.safeParse(error);
  if (!parsed.success) {
    return undefined;
  }
  switch (parsed.data.type) {
    case 'entity.parse.failed':
      return new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON');
    case 'entity.too.large':
      return new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large');
    case 'encoding.unsupported':
    case 'charset.unsupported':
      return new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'The request encoding is not supported');
    default:
      return new AppError(400, 'BAD_REQUEST', 'The request could not be read');
  }
};

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json(errorBody('NOT_FOUND', 'Not found'));
};

export const createErrorHandler =
  (logger: Logger): ErrorRequestHandler =>
  (error: unknown, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const known = toAppError(error);
    if (known) {
      res.status(known.status).json(errorBody(known.code, known.message, known.details));
      return;
    }
    const { requestId } = res.locals;
    logger.error({ requestId, err: error }, 'unhandled error');
    res.status(500).json(errorBody('INTERNAL_ERROR', 'Something went wrong', { requestId }));
  };
