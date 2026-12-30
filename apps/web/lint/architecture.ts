import { posix } from 'node:path';
import {
  createArchitecturePlugin,
  featureOf,
  folderOf,
  isForbiddenFeatureImport,
  type FeatureImports,
} from '../../../lint/architecture-plugin.ts';

const layers = ['shared', 'auth', 'features', 'pages', 'app'] as const;
const testSupport = 'test-support';
const rootFiles: ReadonlySet<string> = new Set(['main.tsx', 'test-setup.ts']);

const rankOf = (folder: string | undefined): number =>
  layers.findIndex((layer) => layer === folder);

const isTestCode = (path: string): boolean =>
  path.includes('/__tests__/') || path.startsWith(`${testSupport}/`) || path === 'test-setup.ts';

const resolveImport = (file: string, specifier: string): string | undefined => {
  const [path = ''] = specifier.split('?');
  if (path.startsWith('@/')) {
    return posix.normalize(path.slice(2));
  }
  return path === '.' || path === '..' || /^\.\.?\//.test(path)
    ? posix.join(posix.dirname(file), path)
    : undefined;
};

export const locationProblem = (file: string): string | undefined => {
  const folder = folderOf(file);
  if (folder === undefined) {
    return rootFiles.has(file)
      ? undefined
      : `Move this file into one of: ${layers.join(', ')}. Only ${[...rootFiles].join(' and ')} live in src.`;
  }
  if (folder !== testSupport && rankOf(folder) === -1) {
    return `"${folder}" is not part of the architecture. Use one of: ${layers.join(', ')}.`;
  }
  if (folder !== 'features') {
    return undefined;
  }
  const [, , ...rest] = file.split('/');
  if (rest.length === 0) {
    return 'Put this file in a feature folder: features/<name>/.';
  }
  return rest.length === 1 && file.endsWith('.tsx')
    ? 'Put feature components in a sub-folder: features/<name>/<sub-folder>/ or features/<name>/components/.'
    : undefined;
};

export const importProblem = (
  file: string,
  specifier: string,
  featureImports: FeatureImports = {},
): string | undefined => {
  const target = resolveImport(file, specifier);
  if (target === undefined) {
    return undefined;
  }
  if (target === '..' || target.startsWith('../')) {
    return 'Do not import files from outside src by path.';
  }
  const from = folderOf(file);
  const to = folderOf(target) ?? (rankOf(target) === -1 ? undefined : target);
  const fromFeature = featureOf(file);
  const toFeature = featureOf(target);
  const crossesFolder = from !== to || fromFeature !== toFeature;

  if (crossesFolder && !specifier.startsWith('@/')) {
    return `Import from another folder with "@/${target}".`;
  }
  if (isTestCode(file)) {
    return undefined;
  }
  if (to === testSupport || target.includes('/__tests__/')) {
    return 'Only tests may import test code.';
  }
  if (from === undefined) {
    return undefined;
  }
  if (to === undefined || rankOf(to) > rankOf(from)) {
    return `"${from}" must not import from "${to ?? target}". Imports only go down: ${layers.toReversed().join(' → ')}.`;
  }
  if (isForbiddenFeatureImport(file, target, featureImports)) {
    return `Feature "${fromFeature}" must not import from "${target}". Combine them in a page.`;
  }
  return undefined;
};

export default createArchitecturePlugin({
  name: 'web-architecture',
  sourceRoot: 'apps/web/src/',
  locationProblem,
  importProblem,
});
