import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  personInputSchema,
  restrictionChangeSchema,
  restrictionInputSchema,
} from '@grocery-planner/shared';
import { accessOf } from '../../auth/access';
import type { ChangeDependencies } from '../../db/change-household';
import type { Database } from '../../db/client';
import { validate } from '../../platform/http/errors';
import {
  addPerson,
  addRestriction,
  changeRestriction,
  deletePerson,
  deleteRestriction,
  listEaters,
  updatePerson,
} from './service';

const idParamsSchema = z.object({ id: z.uuid() });

const listEatersHandler =
  (database: Database): RequestHandler =>
  async (_req, res) => {
    res.json(await listEaters(database, accessOf(res).householdId));
  };

const addPersonHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const input = validate(personInputSchema, req.body);
    res.status(201).json(await addPerson(dependencies, accessOf(res).householdId, input));
  };

const updatePersonHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const input = validate(personInputSchema, req.body);
    res.json(await updatePerson(dependencies, accessOf(res).householdId, id, input));
  };

const deletePersonHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    await deletePerson(dependencies, accessOf(res).householdId, id);
    res.status(204).end();
  };

const addRestrictionHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const input = validate(restrictionInputSchema, req.body);
    res.status(201).json(await addRestriction(dependencies, accessOf(res).householdId, input));
  };

const changeRestrictionHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const change = validate(restrictionChangeSchema, req.body);
    res.json(await changeRestriction(dependencies, accessOf(res).householdId, id, change));
  };

const deleteRestrictionHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    await deleteRestriction(dependencies, accessOf(res).householdId, id);
    res.status(204).end();
  };

export const restrictionRoutes = (dependencies: ChangeDependencies): Router => {
  const router = Router();
  router.get('/people', listEatersHandler(dependencies.database));
  router.post('/people', addPersonHandler(dependencies));
  router.put('/people/:id', updatePersonHandler(dependencies));
  router.delete('/people/:id', deletePersonHandler(dependencies));
  router.post('/restrictions', addRestrictionHandler(dependencies));
  router.patch('/restrictions/:id', changeRestrictionHandler(dependencies));
  router.delete('/restrictions/:id', deleteRestrictionHandler(dependencies));
  return router;
};
