import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { extraInputSchema, lineChangeSchema } from '@grocery-planner/shared';
import { accessOf } from '../../auth/access';
import type { ChangeDependencies } from '../../db/change-household';
import type { Database } from '../../db/client';
import { validate } from '../../platform/http/errors';
import { addExtra, changeMenuLine, deleteExtra, updateExtra } from './item-service';
import { findList } from './service';

const idParamsSchema = z.object({ id: z.uuid() });

const findListHandler =
  (database: Database): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    res.json(await findList(database, accessOf(res).householdId, id));
  };

const addExtraHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const input = validate(extraInputSchema, req.body);
    res.status(201).json(await addExtra(dependencies, accessOf(res).householdId, id, input));
  };

const updateExtraHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const input = validate(extraInputSchema, req.body);
    res.json(await updateExtra(dependencies, accessOf(res).householdId, id, input));
  };

const changeMenuLineHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const change = validate(lineChangeSchema, req.body);
    res.json(await changeMenuLine(dependencies, accessOf(res).householdId, id, change));
  };

const deleteExtraHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    await deleteExtra(dependencies, accessOf(res).householdId, id);
    res.status(204).end();
  };

export const listRoutes = (dependencies: ChangeDependencies): Router => {
  const router = Router();
  router.get('/menus/:id/list', findListHandler(dependencies.database));
  router.post('/menus/:id/list/items', addExtraHandler(dependencies));
  router.put('/list-items/:id', updateExtraHandler(dependencies));
  router.patch('/list-items/:id', changeMenuLineHandler(dependencies));
  router.delete('/list-items/:id', deleteExtraHandler(dependencies));
  return router;
};
