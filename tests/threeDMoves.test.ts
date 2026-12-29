import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { MOVES } from '../src/data/moves';
import { HELD_BACK_MOVE_IDS, THREE_D_MOVE_IDS, is3DMove } from '../src/data/moves/threeD';
import { manStates } from '../src/scenes/three/match3dBout';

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
    expect([...THREE_D_MOVE_IDS, ...HELD_BACK_MOVE_IDS].sort()).toEqual(built);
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

  it('reads every visible man in any match type, facing the way his picture faces', () => {
    const unit = (uid: string, x: number, more: object = {}) => ({
      uid,
      stance: 'up',
      ko: false,
      appearance: { model: uid },
      sprite: { x, y: 300, flipX: x > 500, visible: true },
      ...more,
    });
    const men = manStates({
      players: [unit('a', 100), unit('b', 200, { stance: 'down' })],
      rivals: [unit('c', 900), unit('gone', 800, { sprite: { x: 800, y: 300, flipX: true, visible: false } })],
      ringBox: { left: 0, right: 1000, top: 200, bottom: 400 },
    } as never);
    expect(men.map((m) => m.uid)).toEqual(['a', 'b', 'c']);
    expect(men.map((m) => m.face)).toEqual([1, 1, -1]);
    expect(men.map((m) => m.down)).toEqual([false, true, false]);
    expect(men[0].x).toBeLessThan(men[2].x);
  });
});
