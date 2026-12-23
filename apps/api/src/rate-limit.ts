import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { Request, RequestHandler, Response } from 'express';
import type { Config } from './config';
import { AppError } from './errors';

export interface RateLimitRule {
  limit: number;
  windowMs: number;
}

export interface RateLimits {
  signIn: RateLimitRule;
  write: RateLimitRule;
}

const defaultSignInAttempts = 20;
const defaultWritesPerWindow = 120;

export const rateLimitsFromConfig = (config: Config): RateLimits => ({
  signIn: { limit: config.SIGN_IN_RATE_LIMIT_MAX ?? defaultSignInAttempts, windowMs: 15 * 60_000 },
  write: { limit: config.WRITE_RATE_LIMIT_MAX ?? defaultWritesPerWindow, windowMs: 60_000 },
});

const stateChangingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const isWrite = (req: Pick<Request, 'method'>): boolean => stateChangingMethods.has(req.method);

interface LimiterOptions {
  rule: RateLimitRule;
  applies: (req: Request) => boolean;
  keyOf: (req: Request, res: Response) => string;
}

const createLimiter = ({ rule, applies, keyOf }: LimiterOptions): RequestHandler =>
  rateLimit({
    limit: rule.limit,
    windowMs: rule.windowMs,
    legacyHeaders: false,
    standardHeaders: 'draft-8',
    validate: { xForwardedForHeader: false, forwardedHeader: false },
    skip: (req) => !applies(req),
    keyGenerator: keyOf,
    handler: (_req, res, next) => {
      const retryAfterSeconds =
        Number(res.getHeader('Retry-After')) || Math.ceil(rule.windowMs / 1000);
      next(
        new AppError(429, 'RATE_LIMITED', 'Too many requests, try again later', {
          retryAfterSeconds,
        }),
      );
    },
  });

export const signInRateLimit = (
  rule: RateLimitRule,
  applies: (req: Request) => boolean,
): RequestHandler =>
  createLimiter({ rule, applies, keyOf: (req) => ipKeyGenerator(req.socket.remoteAddress ?? '') });

export const writeRateLimit = (
  rule: RateLimitRule,
  userIdOf: (res: Response) => string,
): RequestHandler => createLimiter({ rule, applies: isWrite, keyOf: (_req, res) => userIdOf(res) });
