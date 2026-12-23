import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { eq } from 'drizzle-orm';
import type { Config } from '../config';
import type { Database } from '../db/client';
import { schema, users } from '../db/schema';
import type { Logger } from '../logger';
import { canSignIn, isEmailInMembers } from './membership';

export const sessionLifetimeSeconds = 90 * 24 * 60 * 60;
const sessionRefreshIntervalSeconds = 24 * 60 * 60;

const authErrorCodes = {
  notAMember: 'not_a_member',
  emailNotVerified: 'email_not_verified',
} as const;

interface AuthDependencies {
  config: Config;
  database: Database;
  logger: Logger;
}

const withoutProviderTokens = <Account extends Record<string, unknown>>(
  account: Account,
): Account => ({
  ...account,
  accessToken: null,
  refreshToken: null,
  idToken: null,
  accessTokenExpiresAt: null,
  refreshTokenExpiresAt: null,
});

const refuse = (logger: Logger, code: string, message: string): never => {
  logger.info({ reason: code }, 'sign-in refused');
  throw new APIError('FORBIDDEN', { code, message });
};

export const createAuth = ({ config, database, logger }: AuthDependencies) => {
  const authLogger = logger.child({ component: 'auth' });
  const secureCookies = new URL(config.APP_ORIGIN).protocol === 'https:';
  const googleConfigured =
    config.GOOGLE_CLIENT_ID !== undefined && config.GOOGLE_CLIENT_SECRET !== undefined;

  return betterAuth({
    appName: 'Grocery Planner',
    baseURL: config.APP_ORIGIN,
    secret: config.BETTER_AUTH_SECRET,
    trustedOrigins: [config.APP_ORIGIN],
    database: drizzleAdapter(database, {
      provider: 'pg',
      usePlural: true,
      schema,
      transaction: true,
    }),
    emailAndPassword: { enabled: config.AUTH_MODE === 'test', disableSignUp: true },
    socialProviders: googleConfigured
      ? {
          google: {
            clientId: config.GOOGLE_CLIENT_ID ?? '',
            clientSecret: config.GOOGLE_CLIENT_SECRET ?? '',
            prompt: 'select_account',
            includeGrantedScopes: false,
            overrideUserInfoOnSignIn: true,
          },
        }
      : {},
    account: {
      storeStateStrategy: 'cookie',
      accountLinking: { enabled: false },
    },
    session: {
      expiresIn: sessionLifetimeSeconds,
      updateAge: sessionRefreshIntervalSeconds,
      cookieCache: { enabled: false },
    },
    rateLimit: { enabled: false },
    telemetry: { enabled: false },
    advanced: {
      database: { generateId: 'uuid' },
      useSecureCookies: secureCookies,
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', secure: secureCookies },
      ipAddress: { disableIpTracking: true },
      disableOriginCheck: false,
      disableCSRFCheck: false,
    },
    onAPIError: { errorURL: `${config.APP_ORIGIN}/` },
    logger: {
      level: 'warn',
      log: (level, message) => {
        authLogger[level]({}, message);
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!user.emailVerified) {
              return refuse(authLogger, authErrorCodes.emailNotVerified, 'Email is not verified');
            }
            if (!(await isEmailInMembers(database, user.email))) {
              return refuse(authLogger, authErrorCodes.notAMember, 'Not a member of a household');
            }
            return undefined;
          },
        },
        update: {
          before: (user) =>
            Promise.resolve({
              data: {
                name: user.name,
                image: user.image,
                email: undefined,
                emailVerified: undefined,
              },
            }),
        },
      },
      session: {
        create: {
          before: async (session) => {
            const [user] = await database
              .select({ id: users.id, email: users.email, emailVerified: users.emailVerified })
              .from(users)
              .where(eq(users.id, session.userId))
              .limit(1);
            if (user === undefined || !(await canSignIn(database, user))) {
              return refuse(authLogger, authErrorCodes.notAMember, 'Not a member of a household');
            }
            return undefined;
          },
        },
      },
      account: {
        create: { before: (account) => Promise.resolve({ data: withoutProviderTokens(account) }) },
        update: { before: (account) => Promise.resolve({ data: withoutProviderTokens(account) }) },
      },
    },
  });
};

export type Auth = ReturnType<typeof createAuth>;
