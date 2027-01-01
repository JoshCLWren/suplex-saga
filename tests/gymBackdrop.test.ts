import { afterEach, expect, test, vi } from 'vitest';
import { createGymBackdrop, gymBackdropPlacement } from '../src/scenes/battle/gymBackdrop';
import { RING_ART } from '../src/scenes/three/ring3d';

afterEach(() => vi.unstubAllGlobals());

test('venue extension remains centred around exactly the same original ring bounds on resize', () => {
  for (const base of [
    { left: -126, top: 120, width: 643, height: 482 },
    { left: 210, top: 15, width: 860, height: 645 },
    { left: 130, top: -40, width: 300, height: 225 },
  ]) {
    const e = gymBackdropPlacement(base);
    expect(e.x).toBe(base.left + base.width / 2);
    expect(e.y).toBe(base.top + base.height / 2);
    expect(e.width / 5).toBe(base.width);
    expect(e.height / 5).toBe(base.height);
  }
});

test('cached underlay extends upper architecture and only narrow outside edges below the wall', () => {
  class Source {
    width = 1120;
    height = 840;
  }
  vi.stubGlobal('HTMLImageElement', Source);
  vi.stubGlobal('HTMLCanvasElement', Source);
  const source = new Source();
  const drawImage = vi.fn();
  const ctx = { drawImage, save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn() };
  const refresh = vi.fn();
  let cached = false;
  const createCanvas = vi.fn(() => {
    cached = true;
    return { getContext: () => ctx, refresh };
  });
  const image = { setDepth: vi.fn() };
  const scene = {
    textures: { exists: () => cached, get: () => ({ getSourceImage: () => source }), createCanvas },
    add: { image: vi.fn(() => image) },
  };
  Reflect.apply(createGymBackdrop, undefined, [scene]);
  Reflect.apply(createGymBackdrop, undefined, [scene]);
  expect(createCanvas).toHaveBeenCalledExactlyOnceWith(RING_ART.base.key + '_venue_extension', 1400, 1050);
  expect(refresh).toHaveBeenCalledOnce();
  const lower = drawImage.mock.calls.slice(-2);
  expect(lower.map((args) => args[3])).toEqual([1, 1]); // no duplicate ring
  expect(image.setDepth).toHaveBeenCalledWith(-1);
});
