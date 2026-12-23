import { Router } from 'express';
import { accessOf } from '../auth/access';
import { AppError } from '../errors';
import type { Logger } from '../logger';
import type { EventBus } from './event-bus';

export const eventRoutes = (events: EventBus, logger: Logger): Router => {
  const router = Router();
  router.get('/events', (_req, res) => {
    const { user, householdId, sessionId } = accessOf(res);
    const { requestId } = res.locals;
    const startedAt = performance.now();
    const disconnect = events.connect({ userId: user.id, householdId, sessionId }, res, () => {
      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();
    });
    if (disconnect === undefined) {
      throw new AppError(429, 'TOO_MANY_CONNECTIONS', 'Too many open live connections');
    }
    res.on('close', () => {
      disconnect();
      logger.info(
        { requestId, durationMs: Math.round(performance.now() - startedAt) },
        'live connection closed',
      );
    });
    logger.info({ requestId }, 'live connection opened');
  });
  return router;
};
