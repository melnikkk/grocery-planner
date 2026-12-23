import { describe, expect, it } from 'vitest';
import { assertTestDatabase } from '../support/test-database';

const base = 'postgres://u:p@127.0.0.1:5433';

describe('assertTestDatabase', () => {
  it('accepts a separate database whose name ends with _test', () => {
    expect(() => assertTestDatabase(`${base}/app_test`, `${base}/app`)).not.toThrow();
  });

  it('refuses the development database', () => {
    expect(() => assertTestDatabase(`${base}/app`, `${base}/app`)).toThrow(/_test|development/);
    expect(() => assertTestDatabase(`${base}/app_test`, `${base}/app_test`)).toThrow(/development/);
  });

  it('refuses names that do not end with _test', () => {
    expect(() => assertTestDatabase(`${base}/grocery_planner`, undefined)).toThrow(/_test/);
  });
});
