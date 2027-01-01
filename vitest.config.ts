import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@pillowfort/web-kit': fileURLToPath(new URL('./vendor/web-kit', import.meta.url)) },
  },
  test: {
    include: [
      'tests/**/*.test.ts',
      'tests/vercelSafety.test.mjs',
      'tests/realMoveStrip.test.mjs',
      'tests/playtestExposeGame.test.mjs',
      'tests/generatedArtifacts.test.mjs',
    ],
  },
});
