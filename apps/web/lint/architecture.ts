import { posix } from 'node:path';

const layers = ['shared', 'auth', 'features', 'pages', 'app'] as const;
const testSupport = 'test-support';
const rootFiles: ReadonlySet<string> = new Set(['main.tsx', 'test-setup.ts']);
const sourceRoot = 'apps/web/src/';

type FeatureImports = Readonly<Record<string, ReadonlyArray<string>>>;

const folderOf = (path: string): string | undefined =>
  path.includes('/') ? path.split('/')[0] : undefined;

const featureOf = (path: string): string | undefined =>
  path.startsWith('features/') ? path.split('/')[1] : undefined;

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
    ? 'Put feature components in features/<name>/components/.'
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
  if (
    fromFeature !== undefined &&
    to === 'features' &&
    fromFeature !== toFeature &&
    (toFeature === undefined || !featureImports[fromFeature]?.includes(toFeature))
  ) {
    return `Feature "${fromFeature}" must not import from "${target}". Combine them in a page.`;
  }
  return undefined;
};

interface SourceNode {
  type: string;
  value?: unknown;
}

interface ImportingNode {
  source?: SourceNode | null;
}

interface RuleContext {
  filename: string;
  options: ReadonlyArray<unknown>;
  report: (problem: { node: object; message: string }) => void;
}

const sourcePath = (filename: string): string | undefined => {
  const path = filename.replaceAll('\\', '/');
  const start = path.lastIndexOf(sourceRoot);
  return start === -1 ? undefined : path.slice(start + sourceRoot.length);
};

const isFeatureImports = (value: unknown): value is FeatureImports =>
  typeof value === 'object' && value !== null && Object.values(value).every(Array.isArray);

const featureImportsFrom = ([option]: ReadonlyArray<unknown>): FeatureImports =>
  typeof option === 'object' &&
  option !== null &&
  'featureImports' in option &&
  isFeatureImports(option.featureImports)
    ? option.featureImports
    : {};

const fileLocation = {
  meta: { schema: [] },
  create: (context: RuleContext) => ({
    Program: (node: object): void => {
      const file = sourcePath(context.filename);
      const message = file === undefined ? undefined : locationProblem(file);
      if (message !== undefined) {
        context.report({ node, message });
      }
    },
  }),
};

const importBoundaries = {
  meta: {
    schema: [
      {
        type: 'object',
        properties: {
          featureImports: {
            type: 'object',
            additionalProperties: { type: 'array', items: { type: 'string' } },
          },
        },
        additionalProperties: false,
      },
    ],
  },
  create: (context: RuleContext) => {
    const check = ({ source }: ImportingNode): void => {
      const file = sourcePath(context.filename);
      if (file === undefined || source == null || typeof source.value !== 'string') {
        return;
      }
      const message = importProblem(file, source.value, featureImportsFrom(context.options));
      if (message !== undefined) {
        context.report({ node: source, message });
      }
    };
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
      TSImportType: check,
    };
  },
};

export default {
  meta: { name: 'web-architecture' },
  rules: { 'file-location': fileLocation, 'import-boundaries': importBoundaries },
};
