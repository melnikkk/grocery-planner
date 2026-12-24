import { randomUUID } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { AppError } from './errors';
import type { Logger } from '../logger';

declare global {
  namespace Express {
    interface Locals {
      requestId: string;
    }
  }
}

export const requestContext =
  (logger: Logger): RequestHandler =>
  (req, res, next) => {
    const requestId = randomUUID();
    const startedAt = performance.now();
    res.locals.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    res.on('finish', () => {
      logger.info(
        {
          requestId,
          method: req.method,
          path: req.originalUrl.split('?')[0],
          status: res.statusCode,
          durationMs: Math.round(performance.now() - startedAt),
        },
        'request completed',
      );
    });
    next();
  };

export const maxBodyBytes = 100 * 1024;

const stateChangingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const isStateChanging = ({ method }: Pick<Request, 'method'>): boolean =>
  stateChangingMethods.has(method);

const jsonContentType = /^application\/json\s*(;|$)/i;

export const requireJsonForWrites: RequestHandler = (req, _res, next) => {
  if (isStateChanging(req) && !jsonContentType.test(req.headers['content-type'] ?? '')) {
    next(
      new AppError(
        415,
        'UNSUPPORTED_MEDIA_TYPE',
        'State-changing requests must send application/json',
      ),
    );
    return;
  }
  next();
};
