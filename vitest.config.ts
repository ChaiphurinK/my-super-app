import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'packages/**/*.test.ts',
      'apps/**/*.test.ts',
    ],
  },
  resolve: {
    alias: {
      '@superapp/core': path.resolve(__dirname, 'packages/core/src/index.ts'),
      '@superapp/db': path.resolve(__dirname, 'packages/db/src/index.ts'),
      '@superapp/mcp': path.resolve(__dirname, 'packages/mcp/src/index.ts'),
    },
  },
});
