import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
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
});
