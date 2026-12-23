import type { IncomingMessage } from 'node:http';
import { fromNodeHeaders } from 'better-auth/node';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { z } from 'zod';
import { AppError } from '../errors';
import type { Config } from '../config';
import type { Auth } from './auth';

const maxBodyBytes = 100 * 1024;

const allowedEndpoints = (config: Config): ReadonlySet<string> =>
  new Set([
    'POST /sign-in/social',
    'GET /callback/google',
    'POST /sign-out',
    ...(config.AUTH_MODE === 'test' ? ['POST /sign-in/email'] : []),
  ]);

export const isSignInAttempt = (req: Pick<Request, 'method' | 'path'>): boolean =>
  (req.method === 'POST' && req.path.startsWith('/sign-in/')) ||
  (req.method === 'GET' && req.path.startsWith('/callback/'));

const readBody = async (req: IncomingMessage): Promise<Buffer> => {
  const chunks: Array<Buffer> = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBodyBytes) {
      throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large');
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
};

const hopByHopHeaders = new Set(['content-length', 'transfer-encoding', 'connection', 'host']);

const toWebRequest = async (req: Request, origin: string): Promise<globalThis.Request> => {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || hopByHopHeaders.has(name)) {
      continue;
    }
    for (const item of Array.isArray(value) ? value : [value]) {
      headers.append(name, item);
    }
  }
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  return new globalThis.Request(new URL(req.originalUrl, origin), {
    method: req.method,
    headers,
    body: hasBody ? new Uint8Array(await readBody(req)) : undefined,
    redirect: 'manual',
  });
};

const authErrorSchema = z.object({ code: z.string().min(1), message: z.string().min(1) });

const sendErrorInSharedShape = async (res: Response, response: globalThis.Response) => {
  const parsed = authErrorSchema.safeParse(await response.json().catch(() => undefined));
  const code = parsed.success ? parsed.data.code : 'AUTH_ERROR';
  const message = parsed.success ? parsed.data.message : 'The request was refused';
  copyCookies(res, response);
  res.status(response.status).json({ error: { code, message, details: {} } });
};

const withoutSessionToken = (body: unknown): unknown => {
  const parsed = z.object({ token: z.unknown() }).loose().safeParse(body);
  if (!parsed.success) {
    return body;
  }
  const { token: _token, ...rest } = parsed.data;
  return rest;
};

const copyCookies = (res: Response, response: globalThis.Response): void => {
  const cookies = response.headers.getSetCookie();
  if (cookies.length > 0) {
    res.setHeader('Set-Cookie', cookies);
  }
};

const copyHeaders = (res: Response, response: globalThis.Response): void => {
  for (const [name, value] of response.headers) {
    if (name !== 'set-cookie' && name !== 'content-length' && name !== 'content-encoding') {
      res.setHeader(name, value);
    }
  }
  copyCookies(res, response);
};

const authHandler = (
  auth: Auth,
  config: Config,
  onSignedOut: (sessionId: string) => void,
): RequestHandler => {
  const allowed = allowedEndpoints(config);
  return async (req, res) => {
    if (!allowed.has(`${req.method} ${req.path}`)) {
      throw new AppError(404, 'NOT_FOUND', 'Not found');
    }
    if (req.method !== 'GET' && req.headers.origin !== config.APP_ORIGIN) {
      throw new AppError(403, 'INVALID_ORIGIN', 'Requests must come from the app');
    }
    const signingOut = req.path === '/sign-out';
    const session = signingOut
      ? await auth.api.getSession({ headers: fromNodeHeaders(req.headers) })
      : null;
    const response = await auth.handler(await toWebRequest(req, config.APP_ORIGIN));
    if (session !== null && response.status < 400) {
      onSignedOut(session.session.id);
    }
    if (response.status >= 400) {
      await sendErrorInSharedShape(res, response);
      return;
    }
    copyHeaders(res, response);
    res.status(response.status);
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length > 0 && response.headers.get('content-type')?.includes('application/json')) {
      res.json(withoutSessionToken(JSON.parse(body.toString('utf8'))));
      return;
    }
    res.send(body);
  };
};

export const authRoutes = (
  auth: Auth,
  config: Config,
  onSignedOut: (sessionId: string) => void,
): Router => {
  const router = Router();
  router.use(authHandler(auth, config, onSignedOut));
  return router;
};
