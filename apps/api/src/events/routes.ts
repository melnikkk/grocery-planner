import { Router } from 'express';
import { accessOf } from '../auth/access';
import { AppError } from '../errors';
import type { Logger } from '../logger';
import { pingFrame, type EventBus } from './event-bus';

export const eventRoutes = (events: EventBus, logger: Logger): Router => {
  const router = Router();
  router.get('/events', (_req, res) => {
    const { user, householdId, sessionId } = accessOf(res);
    const { requestId } = res.locals;
    const startedAt = performance.now();
    const disconnect = events.connect({ userId: user.id, householdId, sessionId }, res);
    if (disconnect === undefined) {
      throw new AppError(429, 'TOO_MANY_CONNECTIONS', 'Too many open live connections');
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(pingFrame);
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
