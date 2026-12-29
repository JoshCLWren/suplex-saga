import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^suplex:move-folder$/,
        replacement: fileURLToPath(new URL('./tests/support/moveFolder.ts', import.meta.url)),
      },
      {
        find: '@pillowfort/web-kit',
        replacement: fileURLToPath(new URL('./vendor/web-kit', import.meta.url)),
      },
    ],
  },
  test: { include: ['tests/**/*.test.ts'] },
});
