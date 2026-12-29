// Embed the generated folder list and its files: a private single-page deployment needs no directory API.
import { readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
export const moveBundle = {
  name: 'move-folder',
  setup(build) {
    build.onResolve({ filter: /^suplex:move-folder$/ }, () => ({ path: 'folder', namespace: 'move-folder' }));
    build.onLoad({ filter: /.*/, namespace: 'move-folder' }, async () => {
      const dir = resolve(build.initialOptions.absWorkingDir, 'moves');
      const files = (await readdir(dir)).filter((f) => f.endsWith('.json') && f !== 'move.schema.json').sort();
      const imports = files.map((f, i) => 'import m' + i + ' from ' + JSON.stringify(join(dir, f)) + ';');
      const list = files.map((f, i) => '[' + JSON.stringify(f) + ',m' + i + ']');
      return {
        contents: imports.join('\n') + '\nexport default [' + list.join(',') + '];',
        resolveDir: dir,
        watchDirs: [dir],
      };
    });
  },
};
