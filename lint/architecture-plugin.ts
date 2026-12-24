export type FeatureImports = Readonly<Record<string, ReadonlyArray<string>>>;

interface Architecture {
  name: string;
  sourceRoot: string;
  locationProblem: (file: string) => string | undefined;
  importProblem: (
    file: string,
    specifier: string,
    featureImports: FeatureImports,
  ) => string | undefined;
}

export const folderOf = (path: string): string | undefined =>
  path.includes('/') ? path.split('/')[0] : undefined;

export const featureOf = (path: string): string | undefined =>
  path.startsWith('features/') ? path.split('/')[1] : undefined;

export const isForbiddenFeatureImport = (
  file: string,
  target: string,
  featureImports: FeatureImports,
): boolean => {
  const from = featureOf(file);
  const to = featureOf(target);
  return (
    from !== undefined &&
    (target === 'features' || target.startsWith('features/')) &&
    from !== to &&
    (to === undefined || !featureImports[from]?.includes(to))
  );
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

const sourcePath = (filename: string, sourceRoot: string): string | undefined => {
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

export const createArchitecturePlugin = ({
  name,
  sourceRoot,
  locationProblem,
  importProblem,
}: Architecture) => {
  const fileLocation = {
    meta: { schema: [] },
    create: (context: RuleContext) => ({
      Program: (node: object): void => {
        const file = sourcePath(context.filename, sourceRoot);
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
        const file = sourcePath(context.filename, sourceRoot);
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

  return {
    meta: { name },
    rules: { 'file-location': fileLocation, 'import-boundaries': importBoundaries },
  };
};
