import { Router, type RequestHandler } from 'express';
import type { SignInOptions } from '@grocery-planner/shared';
import type { Config } from '../../platform/config';

const getSignInOptions =
  (config: Config): RequestHandler =>
  (_req, res) => {
    const body: SignInOptions = { demoSignIn: config.AUTH_MODE === 'test' };
    res.json(body);
  };

export const signInOptionsRoutes = (config: Config): Router => {
  const router = Router();
  router.get('/sign-in-options', getSignInOptions(config));
  return router;
};
