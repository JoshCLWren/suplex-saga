import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { expect, test } from 'vitest';
// The bundler script is plain ESM outside the TypeScript project.
// @ts-expect-error no declaration file for the build plugin
import { moveBundle } from '../scripts/move-bundle.mjs';

test('the embedded move folder lists sorted move files and omits the schema and other files', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'suplex-bundle-test-'));
  try {
    await mkdir(path.join(dir, 'moves'));
    await writeFile(path.join(dir, 'moves', 'b_move.json'), JSON.stringify({ name: 'B' }));
    await writeFile(path.join(dir, 'moves', 'a_move.json'), JSON.stringify({ name: 'A' }));
    await writeFile(path.join(dir, 'moves', 'move.schema.json'), JSON.stringify({ name: 'Schema' }));
    await writeFile(path.join(dir, 'moves', 'notes.txt'), 'not a move');
    const result = await build({
      absWorkingDir: dir,
      stdin: {
        contents: "import list from 'suplex:move-folder'; export default list;",
        resolveDir: dir,
        loader: 'js',
      },
      bundle: true,
      format: 'esm',
      platform: 'node',
      write: false,
      plugins: [moveBundle],
    });
    const out = path.join(dir, 'out.mjs');
    await writeFile(out, result.outputFiles[0].text);
    const { default: entries } = await import(pathToFileURL(out).href);
    expect(entries).toEqual([
      ['a_move.json', { name: 'A' }],
      ['b_move.json', { name: 'B' }],
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
