import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { MOVES } from '../src/data/moves';
import { THREE_D_MOVE_IDS, is3DMove } from '../src/data/moves/threeD';
import { show3DMatch } from '../src/scenes/three/match3dBout';

describe('3D match moves', () => {
  it('offers only built 3D moves, each with a Blender spec to export', () => {
    for (const id of THREE_D_MOVE_IDS) {
      expect(MOVES.has(id), id).toBe(true);
      expect(existsSync(`tools/blender/moves/${id}.json`), id).toBe(true);
    }
    expect(is3DMove('quick_jabs')).toBe(true);
    expect(is3DMove('moonsault')).toBe(false);
  });

  it('lists every built move, not just the earlier ones', () => {
    const built = readdirSync('tools/blender/moves')
      .filter((f) => f.endsWith('.json') && !f.endsWith('.sheet.json') && !f.endsWith('.rules.json'))
      .map((f) => f.slice(0, -5))
      .sort();
    expect([...THREE_D_MOVE_IDS].sort()).toEqual(built);
  });

  it('exports both clips for every built 3D move', () => {
    const glb = readFileSync('assets/3d/match/wrestler.glb');
    const jsonLength = glb.readUInt32LE(12);
    const gltf = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8')) as {
      animations?: { name: string }[];
    };
    const names = new Set((gltf.animations ?? []).map((a) => a.name));
    for (const id of THREE_D_MOVE_IDS) {
      expect(names.has(`${id}_A`), `${id}_A`).toBe(true);
      expect(names.has(`${id}_B`), `${id}_B`).toBe(true);
    }
  });

  it('puts the quick jab first', () => {
    expect(THREE_D_MOVE_IDS[0]).toBe('quick_jabs');
  });

  it('does not put steel cage or area matches on the 3D stage', () => {
    const base = { players: [{}], rivals: [{}] };
    expect(show3DMatch({ ...base, match: {} } as never)).toBe(true);
    expect(show3DMatch({ ...base, match: { isSteelCage: true } } as never)).toBe(false);
    expect(show3DMatch({ ...base, match: { areaMatchType: 'street_fight' } } as never)).toBe(false);
    expect(show3DMatch({ players: [{}, {}], rivals: [{}], match: {} } as never)).toBe(false);
  });

  it('puts a 2v2 tag match on the 3D stage, but not trios or gauntlet', () => {
    const tag = { players: [{}, {}], rivals: [{}, {}], match: { format: 'tag' } };
    expect(show3DMatch(tag as never)).toBe(true);
    expect(show3DMatch({ ...tag, match: { format: 'trios' } } as never)).toBe(false);
    expect(show3DMatch({ ...tag, match: { format: 'tag', isGauntlet: true } } as never)).toBe(false);
  });
});
