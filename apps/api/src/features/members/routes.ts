import { Router, type RequestHandler } from 'express';
import { accessOf } from '../../auth/access';
import type { Database } from '../../db/client';
import { loadMe } from './service';

const getMe =
  (database: Database): RequestHandler =>
  async (_req, res) => {
    res.json(await loadMe(database, accessOf(res)));
  };

export const memberRoutes = (database: Database): Router => {
  const router = Router();
  router.get('/me', getMe(database));
  return router;
};
