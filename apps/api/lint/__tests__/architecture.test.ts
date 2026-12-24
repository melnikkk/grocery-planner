import { describe, expect, it } from 'vitest';
import { importProblem, locationProblem } from '../architecture';

describe('locationProblem', () => {
  it.each([
    'app.ts',
    'index.ts',
    '__tests__/app.test.ts',
    'scripts/migrate.ts',
    'features/members/routes.ts',
    'features/households/time-zone.ts',
    'platform/http/errors.ts',
  ])('accepts %s', (file) => {
    expect(locationProblem(file)).toBeUndefined();
  });

  it.each(['helpers.ts', 'services/members.ts', 'features/members.ts'])('rejects %s', (file) => {
    expect(locationProblem(file)).toBeDefined();
  });
});

describe('importProblem', () => {
  it.each([
    ['app.ts', './features/members/routes'],
    ['app.ts', 'helmet'],
    ['scripts/migrate.ts', '../db/migrate'],
    ['features/members/routes.ts', 'express'],
    ['features/members/routes.ts', './service'],
    ['features/members/routes.ts', '../../db/client'],
    ['features/members/routes.ts', '../../platform/http/errors'],
    ['features/members/service.ts', 'drizzle-orm'],
    ['features/members/service.ts', '../../db/schema'],
    ['features/members/service.ts', '../../auth/access'],
    ['auth/access.ts', '../platform/http/errors'],
    ['db/change-household.ts', '../platform/event-bus'],
    ['platform/http/rate-limit.ts', '../config'],
    ['platform/__tests__/config.test.ts', '../../features/members/service'],
  ])('lets %s import %s', (file, specifier) => {
    expect(importProblem(file, specifier)).toBeUndefined();
  });

  it.each([
    ['platform/config.ts', '../db/client'],
    ['db/client.ts', '../auth/access'],
    ['auth/access.ts', '../features/members/service'],
    ['features/members/service.ts', '../../app'],
    ['features/members/service.ts', '../../scripts/migrate'],
    ['features/members/service.ts', '../households/service'],
    ['features/members/service.ts', '..'],
    ['features/members/service.ts', '../../../package.json'],
    ['features/members/service.ts', '../__tests__/fake'],
  ])('stops %s from importing %s', (file, specifier) => {
    expect(importProblem(file, specifier)).toBeDefined();
  });

  it.each([
    ['features/members/service.ts', 'express'],
    ['features/members/service.ts', '../../platform/http/errors'],
    ['db/change-household.ts', '../platform/http/errors'],
    ['platform/config.ts', './http/errors'],
  ])('keeps HTTP out of %s (%s)', (file, specifier) => {
    expect(importProblem(file, specifier)).toContain('HTTP');
  });

  it.each(['drizzle-orm', 'drizzle-orm/pg-core', 'pg', '../../db/schema'])(
    'keeps the query import %s out of routes',
    (specifier) => {
      expect(importProblem('features/members/routes.ts', specifier)).toContain('service.ts');
    },
  );

  it('allows a listed feature import in that direction only', () => {
    const featureImports = { recipes: ['list'] };
    expect(
      importProblem('features/recipes/service.ts', '../list/service', featureImports),
    ).toBeUndefined();
    expect(
      importProblem('features/list/service.ts', '../recipes/service', featureImports),
    ).toBeDefined();
  });
});
