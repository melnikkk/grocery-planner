import { fromNodeHeaders } from 'better-auth/node';
import type { RequestHandler, Response } from 'express';
import type { Database } from '../db/client';
import { AppError } from '../platform/http/errors';
import type { Auth } from './auth';
import { findMemberAndLink } from './membership';

export interface AccessContext {
  user: { id: string; email: string; name: string };
  sessionId: string;
  memberId: string;
  householdId: string;
}

declare global {
  namespace Express {
    interface Locals {
      access?: AccessContext;
    }
  }
}

export const accessOf = (res: Response): AccessContext => {
  if (res.locals.access === undefined) {
    throw new Error('Route is not behind requireMember');
  }
  return res.locals.access;
};

export const requireMember =
  (auth: Auth, database: Database): RequestHandler =>
  async (req, res, next) => {
    const { headers, response: session } = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
      returnHeaders: true,
    });
    const cookies = headers.getSetCookie();
    if (cookies.length > 0) {
      res.append('Set-Cookie', cookies);
    }
    if (session === null) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue');
    }
    const { user } = session;
    const member = await findMemberAndLink(database, user);
    if (member === undefined) {
      throw new AppError(403, 'NOT_A_MEMBER', 'This account is not a member of a household');
    }
    res.locals.access = {
      user: { id: user.id, email: user.email, name: user.name },
      sessionId: session.session.id,
      memberId: member.id,
      householdId: member.householdId,
    };
    next();
  };
