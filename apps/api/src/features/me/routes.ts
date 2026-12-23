import { Router } from 'express';
import { accessOf } from '../../auth/access';
import type { Database } from '../../db/client';
import { loadMe } from './service';

export const meRoutes = (database: Database): Router => {
  const router = Router();
  router.get('/me', async (_req, res) => {
    res.json(await loadMe(database, accessOf(res)));
  });
  return router;
};
