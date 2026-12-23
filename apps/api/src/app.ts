import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import type { Config } from './config';
import type { Database } from './db/client';
import { createErrorHandler, notFoundHandler } from './errors';
import { healthRoutes } from './features/health/routes';
import { requestContext, requireJsonForWrites } from './http-middleware';
import type { Logger } from './logger';

export interface AppDependencies {
  config: Config;
  database: Database;
  logger: Logger;
}

const bodyLimit = '100kb';

export const createApp = (
  { database, logger }: AppDependencies,
  mountRoutes: (api: Router) => void = () => {},
): Express => {
  const app = express();
  app.use(requestContext(logger));
  app.use(helmet());

  const api = Router();
  api.use(requireJsonForWrites);
  api.use(express.json({ limit: bodyLimit }));
  api.use(healthRoutes(database, logger));
  mountRoutes(api);
  api.use(notFoundHandler);

  app.use('/api', api);
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
};
