import { z } from 'zod';

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().min(0).max(65535),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  WEB_DIST_DIR: z.string().min(1).optional(),
});

export type Config = z.infer<typeof configSchema>;

export class ConfigError extends Error {
  constructor(readonly variables: ReadonlyArray<string>) {
    super(`Invalid environment variables: ${variables.join(', ')}`);
  }
}

export const loadConfig = (env: NodeJS.ProcessEnv): Config => {
  const result = configSchema.safeParse(env);
  if (result.success) {
    return result.data;
  }
  const described = new Set(
    result.error.issues.map((issue) => {
      const name = String(issue.path[0]);
      return env[name] === undefined ? `${name} (missing)` : `${name} (invalid)`;
    }),
  );
  throw new ConfigError([...described]);
};
