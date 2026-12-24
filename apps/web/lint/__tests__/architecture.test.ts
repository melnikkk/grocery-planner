import { describe, expect, it } from 'vitest';
import { importProblem, locationProblem } from '../architecture';

describe('locationProblem', () => {
  it.each([
    'main.tsx',
    'app/routes.tsx',
    'pages/household-page.tsx',
    'features/list/api.ts',
    'features/list/components/list-row.tsx',
    'features/list/__tests__/queries.test.tsx',
    'shared/ui/button.tsx',
    'test-support/fake-event-source.ts',
  ])('accepts %s', (file) => {
    expect(locationProblem(file)).toBeUndefined();
  });

  it.each([
    'helpers.ts',
    'components/button.tsx',
    'features/list.ts',
    'features/list/list-row.tsx',
  ])('rejects %s', (file) => {
    expect(locationProblem(file)).toBeDefined();
  });
});

describe('importProblem', () => {
  it.each([
    ['main.tsx', '@/app/app'],
    ['main.tsx', './index.css'],
    ['app/routes.tsx', '@/pages/menus-page'],
    ['pages/menu-page.tsx', '@/features/list/components/list-row'],
    ['features/list/queries.ts', '@/auth/session-context'],
    ['features/list/queries.ts', './api'],
    ['features/list/components/list-row.tsx', '../queries'],
    ['auth/session-gate.tsx', '@/shared/api/client'],
    ['shared/ui/button.tsx', './utils'],
    ['shared/api/client.ts', 'react'],
    ['auth/__tests__/session-gate.test.tsx', '@/pages/household-page'],
    ['test-setup.ts', '@/test-support/fake-event-source'],
  ])('lets %s import %s', (file, specifier) => {
    expect(importProblem(file, specifier)).toBeUndefined();
  });

  it.each([
    ['shared/api/client.ts', '@/auth/session-queries'],
    ['auth/session-gate.tsx', '@/features/list/api'],
    ['features/list/queries.ts', '@/pages/menu-page'],
    ['features/list/queries.ts', '@/features/stores/api'],
    ['features/list/components/list-row.tsx', '@/features'],
    ['pages/menu-page.tsx', '@/app/routes'],
    ['pages/menu-page.tsx', '@/main'],
    ['pages/menu-page.tsx', '@/test-support/fake-event-source'],
    ['auth/session-gate.tsx', '../../package.json'],
  ])('stops %s from importing %s', (file, specifier) => {
    expect(importProblem(file, specifier)).toBeDefined();
  });

  it.each([
    ['pages/menu-page.tsx', '../shared/ui/button'],
    ['features/list/queries.ts', '../stores/api'],
    ['auth/__tests__/session-gate.test.tsx', '../../shared/api/client'],
  ])('asks %s to use the alias instead of %s', (file, specifier) => {
    expect(importProblem(file, specifier)).toContain('"@/');
  });

  it('allows a listed feature import in that direction only', () => {
    const featureImports = { recipes: ['products'] };
    expect(
      importProblem('features/recipes/queries.ts', '@/features/products/queries', featureImports),
    ).toBeUndefined();
    expect(
      importProblem('features/products/queries.ts', '@/features/recipes/queries', featureImports),
    ).toBeDefined();
  });
});
