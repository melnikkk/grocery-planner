import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../../src/config';

const valid = {
  NODE_ENV: 'development',
  PORT: '3001',
  DATABASE_URL: 'postgres://user:secret-password@127.0.0.1:5433/db',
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
    ]);
  });
});
