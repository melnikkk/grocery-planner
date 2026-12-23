import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import { accessOf, requireMember } from './auth/access';
import { createAuth } from './auth/auth';
import { authRoutes, isSignInAttempt } from './auth/routes';
import type { Config } from './config';
import type { Database } from './db/client';
import { eventRoutes } from './events/routes';
import type { EventBus } from './events/event-bus';
import { createErrorHandler, notFoundHandler } from './errors';
import { healthRoutes } from './features/health/routes';
import { meRoutes } from './features/me/routes';
import { signInOptionsRoutes } from './features/sign-in-options/routes';
import { requestContext, requireJsonForWrites } from './http-middleware';
import type { Logger } from './logger';
import {
  rateLimitsFromConfig,
  signInRateLimit,
  writeRateLimit,
  type RateLimits,
} from './rate-limit';
import { webApp } from './web-app';

export interface AppDependencies {
  config: Config;
  database: Database;
  logger: Logger;
  events: EventBus;
  webRoot?: string;
  rateLimits?: RateLimits;
}

export interface AppRoutes {
  mountPublic?: (api: Router) => void;
  mountProtected?: (api: Router) => void;
}

const bodyLimit = '100kb';

export const createApp = (
  {
    config,
    database,
    logger,
    events,
    webRoot,
    rateLimits = rateLimitsFromConfig(config),
  }: AppDependencies,
  { mountPublic, mountProtected }: AppRoutes = {},
): Express => {
  const app = express();
  const auth = createAuth({ config, database, logger });
  app.use(requestContext(logger));
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'"],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
          manifestSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: null,
        },
      },
    }),
  );

  const api = Router();
  api.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  api.use(requireJsonForWrites);
  api.use(
    '/auth',
    signInRateLimit(rateLimits.signIn, isSignInAttempt, config.TRUSTED_PROXY_ADDRESS),
    authRoutes(auth, config, (sessionId) => {
      events.closeSession(sessionId);
    }),
  );
  api.use(express.json({ limit: bodyLimit }));

  api.use(healthRoutes(database, logger));
  api.use(signInOptionsRoutes(config));
  mountPublic?.(api);

  api.use(requireMember(auth, database));
  api.use(writeRateLimit(rateLimits.write, (res) => accessOf(res).user.id));
  api.use(meRoutes(database));
  api.use(eventRoutes(events, logger));
  mountProtected?.(api);
  api.use(notFoundHandler);

  app.use('/api', api);
  if (webRoot !== undefined) {
    app.use(webApp(webRoot));
  }
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
};
