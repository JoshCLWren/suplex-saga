import { beforeEach, describe, expect, it, vi } from 'vitest';

interface PaintOptions {
  onPose: (pose: number) => void;
  onReady: () => void;
  onDone: () => void;
  onFail: (error: unknown) => void;
}

const captured = vi.hoisted(() => ({ options: null as PaintOptions | null }));

vi.mock('../src/scenes/three/modelSheet', () => ({
  paintModelSheet: vi.fn((_id: string, _ctx: unknown, options: PaintOptions) => {
    captured.options = options;
    return vi.fn();
  }),
}));

import { POSE } from '../src/systems/paperDoll';
import {
  ensureWrestlerTexture,
  waitForWrestlerFrames,
  whenWrestlerFramesReady,
  wrestlerFramesReady,
  wrestlerSheetComplete,
  wrestlerTextureReady,
} from '../src/systems/wrestlerSheets';

let keySeq = 0;

function textureScene() {
  const refresh = vi.fn();
  const ctx = { canvas: { width: 128, height: 128 }, clearRect: vi.fn(), drawImage: vi.fn() };
  const canvasTex = {
    width: 128,
    height: 128,
    getContext: () => ctx,
    add: vi.fn(),
    refresh,
    setFilter: vi.fn(),
  };
  const textures = {
    exists: vi.fn(() => false),
    createCanvas: vi.fn(() => canvasTex),
    get: vi.fn(),
  };
  return { scene: { textures } as never, refresh };
}

beforeEach(() => {
  captured.options = null;
});

describe('frame readiness waits for the GPU-published picture', () => {
  it('keeps a CPU-drawn later pose unready until onDone refreshes and publishes it', async () => {
    const key = `tex_publish_${++keySeq}`;
    const { scene, refresh } = textureScene();
    ensureWrestlerTexture(scene, key, { model: 'rocco' } as never);
    const options = captured.options!;
    expect(options).not.toBeNull();

    options.onPose(POSE.IDLE);
    expect(wrestlerFramesReady(key, [POSE.IDLE])).toBe(false);
    options.onReady();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(wrestlerTextureReady(key)).toBe(true);
    expect(wrestlerFramesReady(key, [POSE.IDLE])).toBe(true);
    expect(wrestlerSheetComplete(key)).toBe(false);

    options.onPose(POSE.STRIKE);
    expect(wrestlerFramesReady(key, [POSE.STRIKE])).toBe(false);
    let frameReady = false;
    whenWrestlerFramesReady(key, [POSE.STRIKE], () => {
      frameReady = true;
    });
    let promiseReady = false;
    const pending = waitForWrestlerFrames(key, [POSE.STRIKE]).then(() => {
      promiseReady = true;
    });
    expect(frameReady).toBe(false);
    expect(promiseReady).toBe(false);
    expect(refresh).toHaveBeenCalledTimes(1);

    options.onDone();
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(wrestlerSheetComplete(key)).toBe(true);
    expect(wrestlerFramesReady(key, [POSE.STRIKE, POSE.WIND_UP, POSE.CLOTHESLINE, POSE.HURT])).toBe(true);
    expect(frameReady).toBe(true);
    await pending;
    expect(promiseReady).toBe(true);
  });
});
