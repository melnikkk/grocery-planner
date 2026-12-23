import { Router } from 'express';
import type { HealthResponse } from '@grocery-planner/shared';
import { AppError } from '../../errors';
import type { Database } from '../../db/client';
import type { Logger } from '../../logger';

const healthQueryTimeoutMs = 2_000;

export const healthRoutes = (database: Database, logger: Logger): Router => {
  const router = Router();
  router.get('/health', async (_req, res) => {
    try {
      const deadline = AbortSignal.timeout(healthQueryTimeoutMs);
      await Promise.race([
        database.$client.query('select 1'),
        new Promise<never>((_resolve, reject) => {
          deadline.addEventListener('abort', () => reject(deadline.reason));
        }),
      ]);
    } catch (error) {
      logger.warn({ err: error }, 'health check failed');
      throw new AppError(503, 'DATABASE_UNAVAILABLE', 'The database is not reachable');
    }
    const body: HealthResponse = { status: 'ok' };
    res.json(body);
  });
  return router;
};
