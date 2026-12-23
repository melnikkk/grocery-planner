import { asc, eq } from 'drizzle-orm';
import { Router } from 'express';
import type { MeResponse } from '@grocery-planner/shared';
import { accessOf } from '../../auth/access';
import type { Database } from '../../db/client';
import { households, members, users } from '../../db/schema';
import { AppError } from '../../errors';

export const meRoutes = (database: Database): Router => {
  const router = Router();
  router.get('/me', async (_req, res) => {
    const { user, householdId } = accessOf(res);
    const [household] = await database
      .select({ id: households.id, name: households.name, timeZone: households.timeZone })
      .from(households)
      .where(eq(households.id, householdId))
      .limit(1);
    if (household === undefined) {
      throw new AppError(404, 'NOT_FOUND', 'Not found');
    }
    const rows = await database
      .select({ id: members.id, email: members.email, name: users.name })
      .from(members)
      .leftJoin(users, eq(users.id, members.userId))
      .where(eq(members.householdId, householdId))
      .orderBy(asc(members.createdAt), asc(members.email));
    const body: MeResponse = {
      user: { id: user.id, email: user.email, displayName: user.name.trim() || user.email },
      household,
      members: rows.map((row) => ({
        id: row.id,
        email: row.email,
        displayName: row.name?.trim() || row.email,
      })),
    };
    res.json(body);
  });
  return router;
};
