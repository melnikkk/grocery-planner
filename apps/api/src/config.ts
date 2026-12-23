import { z } from 'zod';

export const exampleAuthSecret = 'example-secret-for-local-use-only-change-me-0123456789';

const minimumAuthSecretLength = 32;
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

const appOriginSchema = z
  .url({ protocol: /^https?$/ })
  .transform((value) => new URL(value))
  .refine((url) => url.pathname === '/' && url.search === '' && url.hash === '' && !url.username, {
    message: 'must be an origin without path, credentials, query or fragment',
  })
  .transform((url) => url.origin);

const databaseShape = { DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }) };

const optionalWhenBlank = <Schema extends z.ZodType>(schema: Schema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const ipAddress = z.union([z.ipv4(), z.ipv6()]);

const positiveInteger = z.coerce.number().int().min(1);

const configSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    PORT: z.coerce.number().int().min(0).max(65535),
    ...databaseShape,
    WEB_DIST_DIR: z.string().min(1).optional(),
    APP_ORIGIN: appOriginSchema,
    BETTER_AUTH_SECRET: z.string().min(minimumAuthSecretLength),
    AUTH_MODE: z.enum(['google', 'test']),
    GOOGLE_CLIENT_ID: optionalWhenBlank(z.string().min(1)),
    GOOGLE_CLIENT_SECRET: optionalWhenBlank(z.string().min(1)),
    SIGN_IN_RATE_LIMIT_MAX: optionalWhenBlank(positiveInteger),
    WRITE_RATE_LIMIT_MAX: optionalWhenBlank(positiveInteger),
    TRUSTED_PROXY_ADDRESS: optionalWhenBlank(ipAddress),
  })
  .superRefine((config, context) => {
    const reject = (path: keyof typeof config, message: string): void => {
      context.addIssue({ code: 'custom', path: [path], message });
    };
    const hasGoogleId = config.GOOGLE_CLIENT_ID !== undefined;
    const hasGoogleSecret = config.GOOGLE_CLIENT_SECRET !== undefined;
    if (config.AUTH_MODE === 'google' && !hasGoogleId) {
      reject('GOOGLE_CLIENT_ID', 'required when AUTH_MODE=google');
    }
    if (config.AUTH_MODE === 'google' && !hasGoogleSecret) {
      reject('GOOGLE_CLIENT_SECRET', 'required when AUTH_MODE=google');
    }
    if (config.AUTH_MODE === 'test' && hasGoogleId !== hasGoogleSecret) {
      reject('GOOGLE_CLIENT_ID', 'set both Google variables or neither');
    }
    if (config.NODE_ENV !== 'production') {
      return;
    }
    if (config.AUTH_MODE === 'test') {
      reject('AUTH_MODE', 'test mode is not allowed in production');
    }
    if (config.BETTER_AUTH_SECRET === exampleAuthSecret) {
      reject('BETTER_AUTH_SECRET', 'the example secret is not allowed in production');
    }
    const origin = new URL(config.APP_ORIGIN);
    if (origin.protocol !== 'https:' && !loopbackHosts.has(origin.hostname)) {
      reject('APP_ORIGIN', 'must be https in production');
    }
  });

export type Config = z.infer<typeof configSchema>;

export class ConfigError extends Error {
  constructor(readonly variables: ReadonlyArray<string>) {
    super(`Invalid environment variables: ${variables.join(', ')}`);
  }
}

const parseEnv = <Schema extends z.ZodType>(
  schema: Schema,
  env: NodeJS.ProcessEnv,
): z.output<Schema> => {
  const result = schema.safeParse(env);
  if (result.success) {
    return result.data;
  }
  const described = new Set(
    result.error.issues.map((issue) => {
      const name = String(issue.path[0]);
      if (issue.code === 'custom') {
        return `${name} (${issue.message})`;
      }
      return env[name] === undefined ? `${name} (missing)` : `${name} (invalid)`;
    }),
  );
  throw new ConfigError([...described]);
};

export const loadConfig = (env: NodeJS.ProcessEnv): Config => parseEnv(configSchema, env);

export const loadDatabaseUrl = (env: NodeJS.ProcessEnv): string =>
  parseEnv(z.object(databaseShape), env).DATABASE_URL;
