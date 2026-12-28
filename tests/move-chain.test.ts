import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  candidates,
  compatible,
  exportChain,
  validExport,
  validates,
  type Catalog,
} from '../tools/move-chain/chain.js';
import { gifDuration } from '../tools/move-chain/playback.js';

const load = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const catalog: Catalog = load('../tools/blender/positions.json');
const schema = load('../tools/move-chain/chain-schema.json');
const position = schema.properties.positions.items;
describe('move chains', () => {
  test('every rendered spec and authored draft has positions; each rendered clip is pinned', () => {
    const dir = new URL('../tools/blender/moves/', import.meta.url);
    const ids = new Set(
      readdirSync(dir)
        .filter((name) => name.endsWith('.json'))
        .map((name) => name.replace(/(?:\.sheet|\.rules)?\.json$/, ''))
    );
    expect(Object.keys(catalog).sort()).toEqual([...ids].sort());
    for (const [id, move] of Object.entries(catalog)) {
      expect(validates(position, move.start)).toBe(true);
      expect(validates(position, move.end)).toBe(true);
      if (existsSync(new URL(id + '.json', dir))) {
        expect(move.version).toBeGreaterThan(0);
        expect(move.clip).toBe('docs/evidence/blender/' + id + '_v' + move.version + '.gif');
        const bytes = readFileSync(new URL('../' + move.clip, import.meta.url));
        expect(gifDuration(bytes)).toBeGreaterThan(0);
      } else {
        expect(move.version).toBeNull();
        expect(move.clip).toBeUndefined();
      }
    }
  });
  test('only matching end/start wrestler poses and relationship are eligible', () => {
    expect(candidates(catalog, ['quick_jabs'])).toContain('blaze_chop');
    expect(candidates(catalog, ['quick_jabs'])).not.toContain('german_suplex');
    expect(candidates(catalog, ['body_slam'])).not.toContain('quick_jabs');
    expect(candidates(catalog, ['body_slam'])).not.toContain('elbow_drop'); // draft
    expect(compatible(catalog, ['body_slam', 'quick_jabs'])).toBe(false);
    expect(compatible(catalog, ['blaze_chop', 'quick_jabs', 'haymaker'])).toBe(true);
  });
  test('exports one initial boundary and one boundary per clip, validated against schema and catalog', () => {
    const chain = exportChain('Three strikes', catalog, ['quick_jabs', 'blaze_chop', 'haymaker']);
    expect(chain.positions).toHaveLength(4);
    expect(validExport(schema, catalog, chain)).toBe(true);
    expect(validExport(schema, catalog, { ...chain, name: '' })).toBe(false);
    expect(validExport(schema, catalog, { ...chain, positions: chain.positions.slice(1) })).toBe(false);
    expect(validExport(schema, catalog, { ...chain, moves: [{ id: 'quick_jabs', version: 99 }] })).toBe(false);
    expect(validExport(schema, catalog, { ...chain, extra: true })).toBe(false);
    expect(() => exportChain('Bad', catalog, ['body_slam', 'camel_clutch'])).toThrow();
  });
});
