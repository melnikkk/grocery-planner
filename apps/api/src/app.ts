import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import type { Config } from './config';
import type { Database } from './db/client';
import { createErrorHandler, notFoundHandler } from './errors';
import { healthRoutes } from './features/health/routes';
import { requestContext, requireJsonForWrites } from './http-middleware';
import type { Logger } from './logger';
import { webApp } from './web-app';

export interface AppDependencies {
  config: Config;
  database: Database;
  logger: Logger;
  webRoot?: string;
}

const bodyLimit = '100kb';

export const createApp = (
  { database, logger, webRoot }: AppDependencies,
  mountRoutes: (api: Router) => void = () => {},
): Express => {
  const app = express();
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
  api.use(requireJsonForWrites);
  api.use(express.json({ limit: bodyLimit }));
  api.use(healthRoutes(database, logger));
  mountRoutes(api);
  api.use(notFoundHandler);

  app.use('/api', api);
  if (webRoot !== undefined) {
    app.use(webApp(webRoot));
  }
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
};
