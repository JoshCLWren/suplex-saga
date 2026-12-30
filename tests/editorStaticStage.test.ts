import { expect, test } from 'vitest';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stageFileEditor } from '../scripts/stage-file-editor.mjs';
import { readMove } from '../src/data/moveFile/check';

test('stages the current editor below /editor, with shared game model URLs and valid file moves', async () => {
  const output = await mkdtemp(join(tmpdir(), 'suplex-static-editor-'));
  try {
    await stageFileEditor(process.cwd(), output);
    const html = await readFile(join(output, 'editor/index.html'), 'utf8');
    expect(html).toContain('<base href="/" />');
    expect(html).toContain('id="manipulation-mode"');
    expect(html).toContain('id="export"');
    expect(html).toContain('GLTFLoader');
    expect(html).toContain('three-ready');
    for (const file of ['file-editor.css', 'workspace.css', 'file-editor.js', 'favicon.svg']) {
      expect(html).toContain('/editor/' + file);
      expect((await readFile(join(output, 'editor', file))).length).toBeGreaterThan(0);
    }
    const catalogue: string[] = JSON.parse(await readFile(join(output, 'file-moves.json'), 'utf8'));
    expect(catalogue).toContain('body_slam');
    expect(catalogue).not.toContain('move.schema');
    const files = await readdir('moves');
    expect(catalogue).toEqual(
      files
        .filter((file) => /^[a-z][a-z0-9_]*\.json$/.test(file))
        .map((file) => file.slice(0, -5))
        .sort()
    );
    for (const id of catalogue) {
      const file = id + '.json';
      const data = await readFile(join(output, 'moves', file), 'utf8');
      expect(data).toBe(await readFile(join('moves', file), 'utf8'));
      const move = readMove(JSON.parse(data));
      expect(move.ok, file).toBe(true);
    }
    expect((await readdir(output)).sort()).toEqual(['editor', 'file-moves.json', 'moves']);
    // Stage only the editor; root game files and roster assets stay the responsibility of stage-vercel.
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});
