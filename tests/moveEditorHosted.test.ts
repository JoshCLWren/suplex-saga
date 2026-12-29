import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';

test('hosted builds refuse unmanaged output and preserve unrelated files on rebuild', () => {
  const dir = mkdtempSync(join(tmpdir(), 'move-editor-'));
  const build = (out: string) =>
    spawnSync(process.execPath, ['tools/move-editor/build-hosted.mjs', out], { encoding: 'utf8' });
  try {
    const sentinel = join(dir, 'keep.txt');
    writeFileSync(sentinel, 'mine');
    const refused = build(dir);
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain('Refusing to overwrite');
    expect(readFileSync(sentinel, 'utf8')).toBe('mine');

    const out = join(dir, 'site');
    expect(build(out).status).toBe(0);
    writeFileSync(join(out, 'keep.txt'), 'mine');
    writeFileSync(join(out, 'index.html'), 'old');
    expect(build(out).status).toBe(0);
    expect(readFileSync(join(out, 'keep.txt'), 'utf8')).toBe('mine');
    expect(readFileSync(join(out, 'index.html'), 'utf8')).toContain('./tools/move-editor/app.js');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
