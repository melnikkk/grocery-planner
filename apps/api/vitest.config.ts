import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['{src,test}/**/_tests_/*.test.ts'] },
});
