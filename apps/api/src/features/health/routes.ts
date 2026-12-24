import { Router, type RequestHandler } from 'express';
import type { HealthResponse } from '@grocery-planner/shared';
import type { Database } from '../../db/client';
import { AppError } from '../../platform/http/errors';
import type { Logger } from '../../platform/logger';
import { checkDatabase } from './service';

const getHealth =
  (database: Database, logger: Logger): RequestHandler =>
  async (_req, res) => {
    try {
      await checkDatabase(database);
    } catch (error) {
      logger.warn({ err: error }, 'health check failed');
      throw new AppError(503, 'DATABASE_UNAVAILABLE', 'The database is not reachable');
    }
    const body: HealthResponse = { status: 'ok' };
    res.json(body);
  };

export const healthRoutes = (database: Database, logger: Logger): Router => {
  const router = Router();
  router.get('/health', getHealth(database, logger));
  return router;
};
