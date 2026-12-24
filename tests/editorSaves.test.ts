/// <reference types="node" />
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { importSaves, readSaves, writeMove } from '../scripts/editor-saves';
import { newest, pack, unpack } from '../tools/move-editor/store';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'saves-'));
  writeFileSync(join(dir, 'edits.json'), '{}\n');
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

  it('imports a downloaded file without undoing newer work', () => {
    writeMove(dir, 'camel_clutch', entry);
    const taken = importSaves(dir, {
      moves: { camel_clutch: { ...entry, note: 'old', savedAt: '2026-01-01' }, big_boot: entry },
    });
    expect(taken).toEqual(['big_boot']);
    expect(readSaves(dir).moves.camel_clutch).toEqual(entry);
  });

  it('refuses names and shapes it does not know', () => {
    expect(() => writeMove(dir, '__proto__', entry)).toThrow();
    expect(() => writeMove(dir, '../x', entry)).toThrow();
    expect(() => writeMove(dir, 'a', { keys: 'no', savedAt: 'now' })).toThrow();
  });
});

describe('saving to claude.ai', () => {
  it('sends no list inside a list, and gets the loops back', () => {
    const body = { p: 'sitpull' as const, x: 0, y: 0, r: 0, f: 1 as const, tuck: true, cut: [[[1, 2], [3, 4], [5, 6]] as Array<[number, number]>] };
    const full = { ...entry, keys: [{ t: 0, a: body, d: body, e: 'smooth' as const }] };
    const sent = pack(full);
    expect(sent.keys).toBeUndefined();
    expect(unpack(sent)).toEqual(full);
    expect(unpack({ ...entry })).toEqual(entry);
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
