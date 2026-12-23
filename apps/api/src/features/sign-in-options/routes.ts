import { Router } from 'express';
import type { SignInOptions } from '@grocery-planner/shared';
import type { Config } from '../../config';

export const signInOptionsRoutes = (config: Config): Router => {
  const router = Router();
  router.get('/sign-in-options', (_req, res) => {
    const body: SignInOptions = { demoSignIn: config.AUTH_MODE === 'test' };
    res.json(body);
  });
  return router;
};
