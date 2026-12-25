import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { accessOf } from '../../auth/access';
import type { Database } from '../../db/client';
import { validate } from '../../platform/http/errors';
import { findList } from './service';

const menuParamsSchema = z.object({ id: z.uuid() });

const findListHandler =
  (database: Database): RequestHandler =>
  async (req, res) => {
    const { id } = validate(menuParamsSchema, req.params);
    res.json(await findList(database, accessOf(res).householdId, id));
  };

export const listRoutes = (database: Database): Router => {
  const router = Router();
  router.get('/menus/:id/list', findListHandler(database));
  return router;
};
