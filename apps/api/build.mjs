import { build } from 'esbuild';

await build({
  entryPoints: [
    'src/index.ts',
    'src/scripts/migrate.ts',
    'src/scripts/create-household.ts',
    'src/scripts/add-starter-products.ts',
  ],
  outdir: 'dist',
  outbase: 'src',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node26',
  external: ['pg-native'],
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
  logLevel: 'info',
});
