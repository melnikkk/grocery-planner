import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { recipeInputSchema } from '@grocery-planner/shared';
import { accessOf } from '../../auth/access';
import type { ChangeDependencies } from '../../db/change-household';
import type { Database } from '../../db/client';
import { validate } from '../../platform/http/errors';
import { addRecipe, deleteRecipe, findRecipe, listRecipes, updateRecipe } from './service';

const recipeParamsSchema = z.object({ id: z.uuid() });

const listRecipesHandler =
  (database: Database): RequestHandler =>
  async (_req, res) => {
    res.json(await listRecipes(database, accessOf(res).householdId));
  };

const findRecipeHandler =
  (database: Database): RequestHandler =>
  async (req, res) => {
    const { id } = validate(recipeParamsSchema, req.params);
    res.json(await findRecipe(database, accessOf(res).householdId, id));
  };

const addRecipeHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const input = validate(recipeInputSchema, req.body);
    res.status(201).json(await addRecipe(dependencies, accessOf(res).householdId, input));
  };

const updateRecipeHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(recipeParamsSchema, req.params);
    const input = validate(recipeInputSchema, req.body);
    res.json(await updateRecipe(dependencies, accessOf(res).householdId, id, input));
  };

const deleteRecipeHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(recipeParamsSchema, req.params);
    await deleteRecipe(dependencies, accessOf(res).householdId, id);
    res.status(204).end();
  };

export const recipeRoutes = (dependencies: ChangeDependencies): Router => {
  const router = Router();
  router.get('/recipes', listRecipesHandler(dependencies.database));
  router.post('/recipes', addRecipeHandler(dependencies));
  router.get('/recipes/:id', findRecipeHandler(dependencies.database));
  router.put('/recipes/:id', updateRecipeHandler(dependencies));
  router.delete('/recipes/:id', deleteRecipeHandler(dependencies));
  return router;
};
