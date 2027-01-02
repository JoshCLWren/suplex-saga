// Bundles src/main.ts into dist/bundle.js, the file index.html loads.
// Phaser is not bundled: index.html loads it from a CDN as window.Phaser.
import { fileURLToPath } from 'node:url';
import { moveBundle } from './move-bundle.mjs';
import * as esbuild from 'esbuild';

const phaserGlobal = {
  name: 'phaser-global',
  setup(build) {
    build.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'phaser-global' }));
    build.onLoad({ filter: /.*/, namespace: 'phaser-global' }, () => ({
      contents: 'module.exports = globalThis.Phaser;',
      loader: 'js',
    }));
  },
};

const serving = process.argv.includes('--serve');
const options = {
  absWorkingDir: fileURLToPath(new URL('..', import.meta.url)),
  entryPoints: ['src/main.ts'],
  outfile: 'dist/bundle.js',
  bundle: true,
  define: { __LOCAL_DEV__: JSON.stringify(serving) },
  format: 'iife',
  // Inline maps contain every authored move and source file again. Keep them for local development only.
  sourcemap: serving ? 'inline' : false,
  // Reduce production transfer and parsing cost without mangling class/function identifiers.
  minifyWhitespace: !serving,
  minifySyntax: !serving,
  plugins: [phaserGlobal, moveBundle],
  logLevel: 'info',
};

if (serving) {
  const ctx = await esbuild.context({ ...options, write: false });
  // Nodemon uses SIGUSR2 for changes. Release the listener before the child exits,
  // otherwise a replacement context can race the previous esbuild service on the same port.
  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    void ctx.dispose().then(
      () => process.exit(0),
      (error) => {
        console.error(error);
        process.exit(1);
      }
    );
  };
  for (const signal of ['SIGUSR2', 'SIGINT', 'SIGTERM']) process.once(signal, stop);
  // Rebuilds on each page load and serves the bundle from memory; dist/ is not written.
  await ctx.serve({ servedir: '.', host: '127.0.0.1', port: Number(process.env.PORT ?? 8000) });
} else {
  await esbuild.build(options);
}
