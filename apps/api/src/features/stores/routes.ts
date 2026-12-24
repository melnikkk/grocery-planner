import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { storeInputSchema } from '@grocery-planner/shared';
import { accessOf } from '../../auth/access';
import type { ChangeDependencies } from '../../db/change-household';
import type { Database } from '../../db/client';
import { validate } from '../../platform/http/errors';
import { addStore, deleteStore, listStores, updateStore } from './service';

const storeParamsSchema = z.object({ id: z.uuid() });

const listStoresHandler =
  (database: Database): RequestHandler =>
  async (_req, res) => {
    res.json(await listStores(database, accessOf(res).householdId));
  };

const addStoreHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const input = validate(storeInputSchema, req.body);
    res.status(201).json(await addStore(dependencies, accessOf(res).householdId, input));
  };

const updateStoreHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(storeParamsSchema, req.params);
    const input = validate(storeInputSchema, req.body);
    res.json(await updateStore(dependencies, accessOf(res).householdId, id, input));
  };

const deleteStoreHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(storeParamsSchema, req.params);
    await deleteStore(dependencies, accessOf(res).householdId, id);
    res.status(204).end();
  };

export const storeRoutes = (dependencies: ChangeDependencies): Router => {
  const router = Router();
  router.get('/stores', listStoresHandler(dependencies.database));
  router.post('/stores', addStoreHandler(dependencies));
  router.put('/stores/:id', updateStoreHandler(dependencies));
  router.delete('/stores/:id', deleteStoreHandler(dependencies));
  return router;
};
