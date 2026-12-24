/// <reference types="node" />
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { importSaves, readSaves, writeCut, writeMove } from '../scripts/editor-saves';
import { newest } from '../tools/move-editor/store';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'saves-'));
  for (const f of ['edits', 'cuts', 'cut-times']) writeFileSync(join(dir, `${f}.json`), '{}\n');
});

const entry = { keys: [], rules: {}, note: 'x', savedAt: '2026-01-02T00:00:00.000Z' };

describe('saving from the local editor', () => {
  it('writes a move into the game files', () => {
    writeMove(dir, 'camel_clutch', entry);
    expect(JSON.parse(readFileSync(join(dir, 'edits.json'), 'utf8')).camel_clutch).toEqual(entry);
  });

  it('leaves only the date when a move goes back to the original, so an older copy cannot return', () => {
    writeMove(dir, 'camel_clutch', entry);
    writeMove(dir, 'camel_clutch', { savedAt: '2026-01-03T00:00:00.000Z' });
    expect(readSaves(dir).moves.camel_clutch).toEqual({ savedAt: '2026-01-03T00:00:00.000Z' });
  });

  it('adds and clears loops, dating both', () => {
    writeCut(dir, 'sitpull', [[[1, 2], [3, 4], [5, 6]]], '2026-01-02');
    expect(readSaves(dir).cuts.sitpull).toHaveLength(1);
    writeCut(dir, 'sitpull', [], '2026-01-03');
    expect(readSaves(dir).cuts.sitpull).toBeUndefined();
    expect(readSaves(dir).cutTimes.sitpull).toBe('2026-01-03');
  });

  it('imports a downloaded file without undoing newer work', () => {
    writeMove(dir, 'camel_clutch', entry);
    const taken = importSaves(dir, {
      moves: { camel_clutch: { ...entry, note: 'old', savedAt: '2026-01-01' }, big_boot: entry },
      cuts: { kneel: { loops: [[[1, 1], [2, 2], [3, 3]]], savedAt: '2026-01-02' } },
    });
    expect(taken).toEqual(['big_boot', 'loops of kneel']);
    expect(readSaves(dir).moves.camel_clutch).toEqual(entry);
  });

  it('refuses names and shapes it does not know', () => {
    expect(() => writeMove(dir, '__proto__', entry)).toThrow();
    expect(() => writeMove(dir, '../x', entry)).toThrow();
    expect(() => writeMove(dir, 'a', { keys: 'no', savedAt: 'now' })).toThrow();
    expect(() => writeCut(dir, 'sitpull', [[['a', 1]]], 'now')).toThrow();
  });
});

describe('two copies of the same save', () => {
  it('takes the later one, and the other store when neither is dated', () => {
    const old = { savedAt: '2026-01-01' }, late = { savedAt: '2026-01-02' };
    expect(newest(old, late)).toBe(late);
    expect(newest(late, old)).toBe(late);
    const bare = {}, other = {};
    expect(newest(bare, other)).toBe(other);
  });
});
