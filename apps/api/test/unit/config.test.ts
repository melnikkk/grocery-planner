import { describe, expect, it } from 'vitest';
import { ConfigError, exampleAuthSecret, loadConfig, loadDatabaseUrl } from '../../src/config';

const valid = {
  NODE_ENV: 'development',
  PORT: '3001',
  DATABASE_URL: 'postgres://user:secret-password@127.0.0.1:5433/db',
  APP_ORIGIN: 'http://localhost:5173',
  BETTER_AUTH_SECRET: 'a-development-secret-of-at-least-32-characters',
  AUTH_MODE: 'test',
};

const failureOf = (env: NodeJS.ProcessEnv): ConfigError => {
  try {
    loadConfig(env);
  } catch (error) {
    if (error instanceof ConfigError) {
      return error;
    }
    throw error;
  }
  throw new Error('loadConfig did not throw');
};

describe('loadConfig', () => {
  it('reads the optional web directory', () => {
    expect(loadConfig({ ...valid, WEB_DIST_DIR: '/srv/web' }).WEB_DIST_DIR).toBe('/srv/web');
    expect(loadConfig(valid).WEB_DIST_DIR).toBeUndefined();
  });

  it('parses a valid environment', () => {
    expect(loadConfig(valid)).toEqual({
      NODE_ENV: 'development',
      PORT: 3001,
      DATABASE_URL: valid.DATABASE_URL,
      APP_ORIGIN: 'http://localhost:5173',
      BETTER_AUTH_SECRET: valid.BETTER_AUTH_SECRET,
      AUTH_MODE: 'test',
    });
  });

  it('names a missing variable and prints no other values', () => {
    const { DATABASE_URL: _removed, ...rest } = valid;
    const { message } = failureOf(rest);
    expect(message).toContain('DATABASE_URL (missing)');
    expect(message).not.toContain('3001');
    expect(message).not.toContain('development');
  });

  it('names an invalid variable without printing its value', () => {
    const { message } = failureOf({
      ...valid,
      DATABASE_URL: 'mysql://user:secret-password@host/db',
      PORT: 'abc',
    });
    expect(message).toContain('DATABASE_URL (invalid)');
    expect(message).toContain('PORT (invalid)');
    expect(message).not.toContain('secret-password');
    expect(message).not.toContain('abc');
  });

  it('reports every missing variable', () => {
    expect(failureOf({}).variables).toEqual([
      'NODE_ENV (missing)',
      'PORT (missing)',
      'DATABASE_URL (missing)',
      'APP_ORIGIN (missing)',
      'BETTER_AUTH_SECRET (missing)',
      'AUTH_MODE (missing)',
    ]);
  });

  it('reads the sign-in limits and ignores blank optional values', () => {
    const config = loadConfig({
      ...valid,
      SIGN_IN_RATE_LIMIT_MAX: '500',
      WRITE_RATE_LIMIT_MAX: '',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
    });
    expect(config.SIGN_IN_RATE_LIMIT_MAX).toBe(500);
    expect(config.WRITE_RATE_LIMIT_MAX).toBeUndefined();
    expect(config.GOOGLE_CLIENT_ID).toBeUndefined();
    expect(failureOf({ ...valid, SIGN_IN_RATE_LIMIT_MAX: '0' }).variables).toEqual([
      'SIGN_IN_RATE_LIMIT_MAX (invalid)',
    ]);
  });

  it('reads the optional trusted proxy address and rejects anything but an IP address', () => {
    expect(loadConfig(valid).TRUSTED_PROXY_ADDRESS).toBeUndefined();
    expect(
      loadConfig({ ...valid, TRUSTED_PROXY_ADDRESS: '' }).TRUSTED_PROXY_ADDRESS,
    ).toBeUndefined();
    expect(
      loadConfig({ ...valid, TRUSTED_PROXY_ADDRESS: '172.30.0.1' }).TRUSTED_PROXY_ADDRESS,
    ).toBe('172.30.0.1');
    expect(failureOf({ ...valid, TRUSTED_PROXY_ADDRESS: 'proxy.local' }).variables).toEqual([
      'TRUSTED_PROXY_ADDRESS (invalid)',
    ]);
  });

  it('normalises the app origin and rejects anything but an origin', () => {
    expect(loadConfig({ ...valid, APP_ORIGIN: 'http://localhost:5173/' }).APP_ORIGIN).toBe(
      'http://localhost:5173',
    );
    for (const origin of [
      'http://localhost:5173/app',
      'ftp://example.net',
      'localhost',
      'http://a:b@x.net',
    ]) {
      expect(failureOf({ ...valid, APP_ORIGIN: origin }).variables).toHaveLength(1);
    }
  });

  it('requires Google credentials in google mode, and both or neither in test mode', () => {
    const google = { ...valid, AUTH_MODE: 'google' };
    expect(failureOf(google).variables).toEqual([
      'GOOGLE_CLIENT_ID (required when AUTH_MODE=google)',
      'GOOGLE_CLIENT_SECRET (required when AUTH_MODE=google)',
    ]);
    expect(
      loadConfig({ ...google, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' }).AUTH_MODE,
    ).toBe('google');
    expect(failureOf({ ...valid, GOOGLE_CLIENT_ID: 'id' }).variables).toHaveLength(1);
    expect(failureOf({ ...valid, AUTH_MODE: 'other' }).variables).toEqual(['AUTH_MODE (invalid)']);
  });

  it('rejects a short secret in every environment', () => {
    expect(failureOf({ ...valid, BETTER_AUTH_SECRET: 'short' }).variables).toEqual([
      'BETTER_AUTH_SECRET (invalid)',
    ]);
  });

  describe('in production', () => {
    const production = {
      ...valid,
      NODE_ENV: 'production',
      AUTH_MODE: 'google',
      GOOGLE_CLIENT_ID: 'id',
      GOOGLE_CLIENT_SECRET: 'secret',
      APP_ORIGIN: 'https://groceries.example.net',
      BETTER_AUTH_SECRET: 'a-production-secret-of-at-least-32-characters',
    };

    it('accepts a complete google configuration', () => {
      expect(loadConfig(production).NODE_ENV).toBe('production');
    });

    it('refuses test mode', () => {
      expect(failureOf({ ...production, AUTH_MODE: 'test' }).variables).toEqual([
        'AUTH_MODE (test mode is not allowed in production)',
      ]);
    });

    it('refuses the example secret', () => {
      expect(failureOf({ ...production, BETTER_AUTH_SECRET: exampleAuthSecret }).message).toContain(
        'BETTER_AUTH_SECRET (the example secret is not allowed in production)',
      );
    });

    it('refuses a plain http origin, except on this machine', () => {
      expect(
        failureOf({ ...production, APP_ORIGIN: 'http://groceries.example.net' }).message,
      ).toContain('APP_ORIGIN (must be https in production)');
      expect(loadConfig({ ...production, APP_ORIGIN: 'http://localhost:3001' }).APP_ORIGIN).toBe(
        'http://localhost:3001',
      );
    });

    it('never prints the secret', () => {
      const { message } = failureOf({ ...production, BETTER_AUTH_SECRET: exampleAuthSecret });
      expect(message).not.toContain(exampleAuthSecret);
    });
  });
});

describe('loadDatabaseUrl', () => {
  it('needs only the database address', () => {
    expect(loadDatabaseUrl({ DATABASE_URL: valid.DATABASE_URL })).toBe(valid.DATABASE_URL);
    expect(() => loadDatabaseUrl({})).toThrow(ConfigError);
  });
});
