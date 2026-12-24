import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { addMemberRequestSchema } from '@grocery-planner/shared';
import { accessOf } from '../../auth/access';
import type { ChangeDependencies } from '../../db/change-household';
import type { Database } from '../../db/client';
import { validate } from '../../platform/http/errors';
import { addMember, loadMe, removeMember } from './service';

const memberParamsSchema = z.object({ id: z.uuid() });

const getMe =
  (database: Database): RequestHandler =>
  async (_req, res) => {
    res.json(await loadMe(database, accessOf(res)));
  };

const addMemberHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { email } = validate(addMemberRequestSchema, req.body);
    res.status(201).json(await addMember(dependencies, accessOf(res).householdId, email));
  };

const removeMemberHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(memberParamsSchema, req.params);
    await removeMember(dependencies, accessOf(res).householdId, id);
    res.status(204).end();
  };

export const memberRoutes = (dependencies: ChangeDependencies): Router => {
  const router = Router();
  router.get('/me', getMe(dependencies.database));
  router.post('/members', addMemberHandler(dependencies));
  router.delete('/members/:id', removeMemberHandler(dependencies));
  return router;
};
