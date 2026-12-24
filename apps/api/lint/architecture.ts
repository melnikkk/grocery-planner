import { posix } from 'node:path';
import {
  createArchitecturePlugin,
  folderOf,
  isForbiddenFeatureImport,
  type FeatureImports,
} from '../../../lint/architecture-plugin.ts';

const layers = ['platform', 'db', 'auth', 'features'] as const;
const rootFiles: ReadonlySet<string> = new Set(['app.ts', 'index.ts']);
const entryFolder = 'scripts';
const httpPackages = /^(express|express-rate-limit|helmet)(\/|$)/;
const databasePackages = /^(drizzle-orm|pg)(\/|$)/;

const rankOf = (folder: string | undefined): number =>
  layers.findIndex((layer) => layer === folder);

const isTestCode = (path: string): boolean => /(^|\/)__tests__\//.test(path);

const isEntry = (path: string): boolean => rootFiles.has(path) || folderOf(path) === entryFolder;

const isRoutes = (path: string): boolean => /^features\/[^/]+\/routes\.ts$/.test(path);

const mayUseHttp = (path: string): boolean =>
  isEntry(path) || isRoutes(path) || folderOf(path) === 'auth' || path.startsWith('platform/http/');

const isWithin = (path: string, folder: string): boolean =>
  path === folder || path.startsWith(`${folder}/`);

const resolveImport = (file: string, specifier: string): string | undefined =>
  /^\.\.?(\/|$)/.test(specifier) ? posix.join(posix.dirname(file), specifier) : undefined;

export const locationProblem = (file: string): string | undefined => {
  if (isTestCode(file) || isEntry(file)) {
    return undefined;
  }
  const folder = folderOf(file);
  if (folder === undefined) {
    return `Move this file into one of: ${layers.join(', ')}. Only ${[...rootFiles].join(' and ')} live in src.`;
  }
  if (rankOf(folder) === -1) {
    return `"${folder}" is not part of the architecture. Use one of: ${[...layers, entryFolder].join(', ')}.`;
  }
  return folder === 'features' && file.split('/').length < 3
    ? 'Put this file in a feature folder: features/<name>/.'
    : undefined;
};

export const importProblem = (
  file: string,
  specifier: string,
  featureImports: FeatureImports = {},
): string | undefined => {
  if (isTestCode(file)) {
    return undefined;
  }
  const target = resolveImport(file, specifier);
  if (!mayUseHttp(file) && httpPackages.test(specifier)) {
    return 'Only routes, auth and platform/http handle HTTP. Throw a DomainError instead of an HTTP error.';
  }
  if (isRoutes(file) && databasePackages.test(specifier)) {
    return 'Routes do not query the database. Move the query to service.ts.';
  }
  if (target === undefined) {
    return undefined;
  }
  if (target === '..' || target.startsWith('../')) {
    return 'Do not import files from outside src by path.';
  }
  if (isTestCode(target)) {
    return 'Only tests may import test code.';
  }
  if (isEntry(file)) {
    return undefined;
  }
  const from = folderOf(file);
  const to = folderOf(target) ?? target;
  if (rankOf(to) === -1 || rankOf(to) > rankOf(from)) {
    return `"${from}" must not import from "${to}". Imports only go down: ${layers.toReversed().join(' → ')}.`;
  }
  if (isForbiddenFeatureImport(file, target, featureImports)) {
    return `Feature "${file.split('/')[1]}" must not import from "${target}". Allow the direction in .oxlintrc.json if both must change in one transaction.`;
  }
  if (!mayUseHttp(file) && isWithin(target, 'platform/http')) {
    return 'Only routes, auth and platform/http handle HTTP. Throw a DomainError instead of an HTTP error.';
  }
  return isRoutes(file) && isWithin(target, 'db/schema')
    ? 'Routes do not query the database. Move the query to service.ts.'
    : undefined;
};

export default createArchitecturePlugin({
  name: 'api-architecture',
  sourceRoot: 'apps/api/src/',
  locationProblem,
  importProblem,
});
