import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  lineChangeSchema,
  listItemInputSchema,
  oneOffInputSchema,
  productExtrasInputSchema,
} from '@grocery-planner/shared';
import { accessOf } from '../../auth/access';
import type { ChangeDependencies } from '../../db/change-household';
import type { Database } from '../../db/client';
import { validate } from '../../platform/http/errors';
import { changeLine } from './line-changes';
import { addOneOff, deleteOneOff, updateOneOff } from './one-off-items';
import { addMissingProducts, addProductExtra } from './product-extras';
import { findList } from './service';

const idParamsSchema = z.object({ id: z.uuid() });

const findListHandler =
  (database: Database): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    res.json(await findList(database, accessOf(res).householdId, id));
  };

const addItemHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const input = validate(listItemInputSchema, req.body);
    const { householdId } = accessOf(res);
    const line =
      'productId' in input
        ? addProductExtra(dependencies, householdId, id, input)
        : addOneOff(dependencies, householdId, id, input);
    res.status(201).json(await line);
  };

const addMissingProductsHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const input = validate(productExtrasInputSchema, req.body);
    await addMissingProducts(dependencies, accessOf(res).householdId, id, input);
    res.status(204).end();
  };

const updateOneOffHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const input = validate(oneOffInputSchema, req.body);
    res.json(await updateOneOff(dependencies, accessOf(res).householdId, id, input));
  };

const changeLineHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const change = validate(lineChangeSchema, req.body);
    res.json(await changeLine(dependencies, accessOf(res).householdId, id, change));
  };

const deleteOneOffHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    await deleteOneOff(dependencies, accessOf(res).householdId, id);
    res.status(204).end();
  };

export const listRoutes = (dependencies: ChangeDependencies): Router => {
  const router = Router();
  router.get('/menus/:id/list', findListHandler(dependencies.database));
  router.post('/menus/:id/list/items', addItemHandler(dependencies));
  router.post('/menus/:id/list/extras', addMissingProductsHandler(dependencies));
  router.put('/list-items/:id', updateOneOffHandler(dependencies));
  router.patch('/list-items/:id', changeLineHandler(dependencies));
  router.delete('/list-items/:id', deleteOneOffHandler(dependencies));
  return router;
};
