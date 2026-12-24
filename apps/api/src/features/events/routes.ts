import { Router, type RequestHandler } from 'express';
import { accessOf } from '../../auth/access';
import { AppError } from '../../platform/http/errors';
import type { Logger } from '../../platform/logger';
import { pingFrame, type EventBus } from '../../platform/event-bus';

const openEventStream =
  (events: EventBus, logger: Logger): RequestHandler =>
  (_req, res) => {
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
  };

export const eventRoutes = (events: EventBus, logger: Logger): Router => {
  const router = Router();
  router.get('/events', openEventStream(events, logger));
  return router;
};
