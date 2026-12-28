import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  builtMoves,
  candidates,
  compatible,
  departureCounts,
  endPosition,
  exportChain,
  insertAt,
  insertOptions,
  leaving,
  loadMove,
  piecesOfMove,
  removeAt,
  startPositions,
  swapAt,
  swapOptions,
  validExport,
  validates,
} from '../tools/move-chain/chain.js';
import { gifDuration } from '../tools/move-chain/playback.js';
import { gifFrameCount } from '../tools/move-chain/gif.js';

type Piece = {
  id: string;
  move: string;
  from: string;
  to: string;
  frames: [number, number];
};
type Catalog = {
  moves: Record<string, { version: number; clip: string }>;
  positions: Record<string, { label: string; note: string }>;
  pieces: Piece[];
};

const load = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const catalog: Catalog = load('../tools/move-chain/pieces.json');
const schema = load('../tools/move-chain/chain-schema.json');
const built: Record<string, { version: number; clip: string }> = load('../tools/blender/positions.json');
const frameCounts = new Map<string, number>();

function clipFrames(clip: string) {
  if (!frameCounts.has(clip)) {
    const bytes = readFileSync(new URL('../' + clip, import.meta.url));
    expect(gifDuration(bytes)).toBeGreaterThan(0);
    frameCounts.set(clip, gifFrameCount(bytes));
  }
  return frameCounts.get(clip)!;
}

describe('move pieces', () => {
  test('every piece names known positions and its built clip', () => {
    const names = Object.keys(catalog.positions);
    for (const piece of catalog.pieces) {
      expect(names, piece.id).toContain(piece.from);
      expect(names, piece.id).toContain(piece.to);
      const move = catalog.moves[piece.move];
      expect(move, piece.id).toBeTruthy();
      expect(move.version, piece.id).toBe(built[piece.move].version);
      expect(move.clip, piece.id).toBe(built[piece.move].clip);
    }
    expect(new Set(catalog.pieces.map((piece) => piece.id)).size).toBe(catalog.pieces.length);
    expect(Object.keys(catalog.moves).sort()).toEqual(
      catalog.pieces
        .map((piece) => piece.move)
        .filter((id, i, all) => all.indexOf(id) === i)
        .sort()
    );
  });

  test('every piece range is inside its clip', () => {
    for (const piece of catalog.pieces) {
      const [from, to] = piece.frames;
      expect(from, piece.id).toBeGreaterThanOrEqual(0);
      expect(to, piece.id).toBeGreaterThan(from);
      expect(to, piece.id).toBeLessThan(clipFrames(catalog.moves[piece.move].clip));
    }
  });

  test('every join is position-compatible and every other pair is not', () => {
    let joins = 0;
    for (const a of catalog.pieces) {
      for (const b of catalog.pieces) {
        const expected = a.to === b.from;
        expect(compatible(catalog, [a.id, b.id]), a.id + ' -> ' + b.id).toBe(expected);
        if (expected) joins++;
      }
    }
    expect(joins).toBeGreaterThan(catalog.pieces.length);
    for (const position of Object.keys(catalog.positions)) {
      const next = leaving(catalog, position);
      for (const piece of next) expect(compatible(catalog, [piece.id]), piece.id).toBe(true);
    }
  });

  test('every built move loads as a valid chain covering its pieces', () => {
    const builtIds = Object.keys(built)
      .filter((id) => built[id].version !== null)
      .sort();
    expect(builtIds.length).toBeGreaterThan(0);
    expect(builtMoves(catalog)).toEqual(builtIds);
    for (const id of builtIds) {
      const loaded = loadMove(catalog, id);
      expect(loaded, id).toBeTruthy();
      expect(loaded!.origin, id).toBe(id);
      const own = piecesOfMove(catalog, id);
      expect(loaded!.chain, id).toEqual(own);
      expect(compatible(catalog, loaded!.chain), id).toBe(true);
      expect(own.length, id).toBeGreaterThan(0);
      const pieces = own.map((pieceId) => catalog.pieces.find((piece) => piece.id === pieceId)!);
      expect(pieces[0].frames[0], id).toBe(0);
      for (let i = 1; i < pieces.length; i++) {
        expect(pieces[i].frames[0], id).toBe(pieces[i - 1].frames[1]);
        expect(pieces[i].from, id).toBe(pieces[i - 1].to);
      }
      expect(pieces.at(-1)!.frames[1], id).toBeLessThan(clipFrames(catalog.moves[id].clip));
      const value = exportChain('Loaded ' + id, catalog, loaded!.chain, id);
      expect(value.origin, id).toBe(id);
      expect(validExport(schema, catalog, value), id).toBe(true);
    }
    expect(loadMove(catalog, 'not_a_move')).toBeNull();
  });

  test('pieces can be removed, swapped and added at any position', () => {
    const chain = loadMove(catalog, 'body_slam')!.chain;
    expect(swapOptions(catalog, chain, 0)).toContain('belly_lift');
    expect(swapOptions(catalog, chain, 0)).not.toContain('belly_lock');
    const swapped = swapAt(catalog, chain, 0, 'belly_lift');
    expect(swapped).toBeTruthy();
    expect(compatible(catalog, swapped!)).toBe(true);
    expect(compatible(catalog, [swapped![0], ...chain.slice(1)])).toBe(true);
    expect(swapAt(catalog, chain, 0, 'belly_lock')).toBeNull();
    expect(insertOptions(catalog, chain, 1)).toEqual([]);
    expect(insertAt(catalog, chain, 1, 'belly_lift')).toBeNull();
    const before = insertAt(catalog, chain, 0, 'quick_jabs_hit');
    expect(before).toBeTruthy();
    expect(compatible(catalog, before!)).toBe(true);
    const after = insertAt(catalog, chain, chain.length, 'kneeling_recover');
    expect(after).toBeTruthy();
    expect(compatible(catalog, after!)).toBe(true);
    const trimmed = removeAt(catalog, chain, chain.length - 1);
    expect(trimmed.chain).toEqual(chain.slice(0, -1));
    expect(trimmed.dropped).toEqual([]);
    const holed = removeAt(catalog, chain, 1);
    expect(holed.chain).toEqual(chain.slice(0, 1));
    expect(holed.dropped).toEqual(chain.slice(2));
    const selfLoop = [chain[1], 'snap_lock', chain[1]];
    expect(compatible(catalog, [chain[0], chain[1]])).toBe(true);
    expect(compatible(catalog, selfLoop)).toBe(false);
    const joined = [chain[0], 'snap_lock', 'snap_lift', 'snap_slam'];
    expect(compatible(catalog, joined)).toBe(true);
    const kept = removeAt(catalog, joined, 1);
    expect(kept.chain).toEqual([chain[0], 'snap_lift', 'snap_slam']);
    expect(kept.dropped).toEqual([]);
  });

  test('every piece is reachable from a start position', () => {
    const seen = new Set<string>();
    const queue = startPositions(catalog);
    for (let i = 0; i < queue.length; i++) {
      for (const piece of leaving(catalog, queue[i])) {
        if (seen.has(piece.id)) continue;
        seen.add(piece.id);
        queue.push(piece.to);
      }
    }
    expect(seen.size).toBe(catalog.pieces.length);
  });

  test('a chain made from two moves exports, validates and reports its route', () => {
    const chain = ['body_slam_lift', 'exploder_over', 'exploder_slam'];
    expect(compatible(catalog, chain)).toBe(true);
    expect(candidates(catalog, ['body_slam_lift'])).toContain('exploder_over');
    expect(candidates(catalog, ['body_slam_lift'])).not.toContain('exploder_slam');
    expect(endPosition(catalog, chain)).toBe('grounded');
    expect(leaveCount('standing_facing')).toBeGreaterThan(5);
    const value = exportChain('Body slam into exploder', catalog, chain);
    expect(value.pieces.map((piece) => piece.move)).toEqual(['body_slam', 'exploder_suplex', 'exploder_suplex']);
    expect(value.positions).toEqual(['standing_facing', 'across_chest', 'inverted_released', 'grounded']);
    expect('origin' in value).toBe(false);
    expect(validExport(schema, catalog, value)).toBe(true);
    const withOrigin = exportChain('Body slam into exploder', catalog, chain, 'body_slam');
    expect(withOrigin.origin).toBe('body_slam');
    expect(validExport(schema, catalog, withOrigin)).toBe(true);
    expect(validExport(schema, catalog, { ...withOrigin, origin: 'not_a_move' })).toBe(false);
    expect(() => exportChain('Bad origin', catalog, chain, 'not_a_move')).toThrow();
    expect(validates(schema, value)).toBe(true);
    expect(validExport(schema, catalog, { ...value, name: '' })).toBe(false);
    expect(validExport(schema, catalog, { ...value, positions: value.positions.slice(1) })).toBe(false);
    expect(validExport(schema, catalog, { ...value, pieces: [{ ...value.pieces[0], version: 99 }] })).toBe(false);
    expect(validExport(schema, catalog, { ...value, extra: true })).toBe(false);
    expect(() => exportChain('Bad', catalog, ['body_slam_lift', 'exploder_slam'])).toThrow();
  });

  test('positions leaving counts add up to the piece total', () => {
    const counts = departureCounts(catalog);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(catalog.pieces.length);
    for (const position of Object.keys(catalog.positions)) {
      expect(counts[position], position).toBe(leaving(catalog, position).length);
    }
  });
});

function leaveCount(position: string) {
  return departureCounts(catalog)[position];
}
