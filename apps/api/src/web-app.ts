import { join } from 'node:path';
import express, { Router, type RequestHandler } from 'express';
import { notFoundHandler } from './errors';

const oneYearSeconds = 365 * 24 * 60 * 60;

const wantsHtml: RequestHandler = (req, _res, next) => {
  const isRead = req.method === 'GET' || req.method === 'HEAD';
  next(isRead && (req.get('Accept') ?? '').includes('text/html') ? undefined : 'route');
};

export const webApp = (webRoot: string): Router => {
  const router = Router();
  const indexFile = join(webRoot, 'index.html');

  router.use(
    '/assets',
    express.static(join(webRoot, 'assets'), {
      index: false,
      maxAge: oneYearSeconds * 1000,
      immutable: true,
    }),
    notFoundHandler,
  );
  router.use(
    express.static(webRoot, {
      index: false,
      setHeaders: (res, path) => {
        if (path.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }),
  );
  router.get('/{*path}', wantsHtml, (_req, res) => {
    res.sendFile(indexFile, { headers: { 'Cache-Control': 'no-cache' } });
  });
  return router;
};
