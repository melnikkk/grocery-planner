import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { dishChangeSchema, dishInputSchema, menuInputSchema } from '@grocery-planner/shared';
import { accessOf } from '../../auth/access';
import type { ChangeDependencies } from '../../db/change-household';
import type { Database } from '../../db/client';
import { validate } from '../../platform/http/errors';
import {
  addDish,
  addMenu,
  changeDish,
  deleteMenu,
  findMenu,
  listMenus,
  removeDish,
} from './service';

const menuParamsSchema = z.object({ id: z.uuid() });
const dishParamsSchema = menuParamsSchema.extend({ dishId: z.uuid() });

const listMenusHandler =
  (database: Database): RequestHandler =>
  async (_req, res) => {
    res.json(await listMenus(database, accessOf(res).householdId));
  };

const findMenuHandler =
  (database: Database): RequestHandler =>
  async (req, res) => {
    const { id } = validate(menuParamsSchema, req.params);
    res.json(await findMenu(database, accessOf(res).householdId, id));
  };

const addMenuHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const input = validate(menuInputSchema, req.body);
    res.status(201).json(await addMenu(dependencies, accessOf(res).householdId, input));
  };

const deleteMenuHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(menuParamsSchema, req.params);
    await deleteMenu(dependencies, accessOf(res).householdId, id);
    res.status(204).end();
  };

const addDishHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(menuParamsSchema, req.params);
    const { recipeId } = validate(dishInputSchema, req.body);
    res.status(201).json(await addDish(dependencies, accessOf(res).householdId, id, recipeId));
  };

const changeDishHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id, dishId } = validate(dishParamsSchema, req.params);
    const { portions } = validate(dishChangeSchema, req.body);
    const { householdId } = accessOf(res);
    res.json(await changeDish(dependencies, householdId, id, dishId, portions));
  };

const removeDishHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id, dishId } = validate(dishParamsSchema, req.params);
    await removeDish(dependencies, accessOf(res).householdId, id, dishId);
    res.status(204).end();
  };

export const menuRoutes = (dependencies: ChangeDependencies): Router => {
  const router = Router();
  router.get('/menus', listMenusHandler(dependencies.database));
  router.post('/menus', addMenuHandler(dependencies));
  router.get('/menus/:id', findMenuHandler(dependencies.database));
  router.delete('/menus/:id', deleteMenuHandler(dependencies));
  router.post('/menus/:id/dishes', addDishHandler(dependencies));
  router.patch('/menus/:id/dishes/:dishId', changeDishHandler(dependencies));
  router.delete('/menus/:id/dishes/:dishId', removeDishHandler(dependencies));
  return router;
};
