import { afterEach, describe, expect, it, vi } from 'vitest';
import { matchFiles } from '../src/data/moveFile/catalogue';
import { NativePreparation, type NativeRequest } from '../src/scenes/stage/nativePreparation';
import type { PairScene } from '../src/scenes/three/pairRenderer';
import type { PairEnvelope } from '../src/scenes/three/pairBounds';
import type { RingGeometry } from '../src/scenes/stage/types';
import snap from '../moves/snap_suplex.json';
import splash from '../moves/top_rope_splash.json';

vi.mock('../src/scenes/three/pairRenderer', () => ({ pairScene: vi.fn() }));

const ring: RingGeometry = {
  left: 0,
  right: 400,
  top: 0,
  bottom: 200,
  postLeft: 0,
  postRight: 400,
  postY: 40,
  interiorAt: () => [-50, 450],
};
const pair: PairEnvelope = { x: [-1, 1], z: [-0.5, 0.5] };
const actor = (team: 'player' | 'rival', model: string): NativeRequest['attacker'] => ({
  team,
  appearance: { model },
  outCold: false,
  unitScale: 1.6,
  homeY: 100,
});
const request = (): NativeRequest => ({
  move: { id: 'snap_suplex' },
  attacker: actor('player', 'kojiro'),
  target: actor('rival', 'tane'),
  outcome: 'land',
});
function fake(bounds = pair): PairScene {
  return {
    length: 1000,
    draw: vi.fn(() => ({ a: 0, b: 1, up: { a: 1, b: 1 } })),
    placementBounds: vi.fn(() => bounds),
    dispose: vi.fn(),
  };
}
afterEach(() => {
  matchFiles.remove('snap_suplex');
  matchFiles.remove('top_rope_splash');
});

describe('ordinary native staging preflight', () => {
  it('retains the exact prepared scene, caches one envelope per actual pair and file', async () => {
    expect(matchFiles.put(snap).ok).toBe(true);
    const first = fake(),
      second = fake(),
      third = fake(),
      load = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second).mockResolvedValueOnce(third);
    const prep = new NativePreparation(load),
      o = request();
    expect(await prep.check(o, ring)).toBe(true);
    expect(first.placementBounds).toHaveBeenCalledTimes(1);
    expect(first.draw).not.toHaveBeenCalled();
    expect(prep.take(o)?.scene).toBe(first);
    expect(first.dispose).not.toHaveBeenCalled();
    expect(await prep.check(o, ring)).toBe(true);
    expect(second.placementBounds).not.toHaveBeenCalled();
    expect(prep.take(o)?.scene).toBe(second);
    expect(matchFiles.put(structuredClone(snap)).ok).toBe(true);
    expect(await prep.check(o, ring)).toBe(true);
    expect(third.placementBounds).toHaveBeenCalledTimes(1);
    prep.dispose();
    expect(third.dispose).toHaveBeenCalledTimes(1);
  });
  it('reports no room before any real rendering and releases the unused pair', async () => {
    expect(matchFiles.put(snap).ok).toBe(true);
    const scene = fake({ x: [-8, 8], z: [-1, 1] });
    const prep = new NativePreparation(async () => scene),
      o = request();
    expect(await prep.check(o, ring)).toBe(false);
    expect(scene.dispose).toHaveBeenCalledTimes(1);
    expect(scene.draw).not.toHaveBeenCalled();
    expect(prep.take(o)).toBeUndefined();
  });
  it('does not preflight anchored top-rope or non-ring actions', async () => {
    expect(matchFiles.put(splash).ok).toBe(true);
    expect(matchFiles.put(snap).ok).toBe(true);
    const load = vi.fn(async () => fake()),
      prep = new NativePreparation(load);
    expect(await prep.check({ ...request(), move: { id: 'top_rope_splash' } }, ring)).toBe(true);
    expect(await prep.check(request(), { ...ring, interiorAt: undefined })).toBe(true);
    expect(load).not.toHaveBeenCalled();
  });
});
