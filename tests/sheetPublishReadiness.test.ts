import { beforeEach, describe, expect, it, test, vi } from 'vitest';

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
import { generateDeterministicAppearance } from '../src/systems/characterRenderer';
import {
  ensureWrestlerTexture,
  retireGymSheets,
  waitForWrestlerFrames,
  whenWrestlerFramesReady,
  whenWrestlerTexturesReady,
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
    remove: vi.fn(),
  };
  return { scene: { textures } as never, refresh, textures, canvasTex };
}

beforeEach(() => {
  captured.options = null;
});

describe('frame readiness waits for the GPU-published picture', () => {
  it('never marks a failed model as a ready blank sheet; the match receives the failed actor', () => {
    const key = `tex_failure_${++keySeq}`;
    const { scene } = textureScene();
    ensureWrestlerTexture(scene, key, { model: 'kojiro-sakamoto' } as never);
    const ready = vi.fn();
    const failure = vi.fn();
    whenWrestlerTexturesReady([key], ready, failure);
    captured.options!.onFail(new Error('missing model'));
    expect(wrestlerTextureReady(key)).toBe(false);
    expect(wrestlerSheetComplete(key)).toBe(false);
    expect(ready).not.toHaveBeenCalled();
    expect(failure).toHaveBeenCalledWith(key);
    const late = vi.fn();
    whenWrestlerTexturesReady([key], ready, late);
    expect(late).toHaveBeenCalledWith(key);
  });

  it('rebuilds a failed cached sheet when the wrestler is requested again', () => {
    const key = `tex_retry_${++keySeq}`;
    const { scene, textures, canvasTex } = textureScene();
    const appearance = { ...generateDeterministicAppearance(1, 'Technician'), model: 'kojiro-sakamoto' };
    ensureWrestlerTexture(scene, key, appearance);
    const first = captured.options!;
    first.onFail(new Error('missing model'));
    textures.exists.mockReturnValue(true);
    textures.get.mockReturnValue(canvasTex);
    ensureWrestlerTexture(scene, key, appearance);
    expect(captured.options).not.toBe(first);
    const ready = vi.fn();
    whenWrestlerTexturesReady([key], ready);
    expect(ready).not.toHaveBeenCalled();
    captured.options!.onPose(POSE.IDLE);
    captured.options!.onReady();
    expect(ready).toHaveBeenCalledOnce();
  });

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

test('next gym booking discards only inactive gym sheets, and stale painters cannot publish', () => {
  const { scene, textures, refresh, canvasTex } = textureScene();
  const make = (key: string, model: string, gym: boolean) => {
    textures.exists.mockReturnValue(false);
    ensureWrestlerTexture(
      scene,
      key,
      { ...generateDeterministicAppearance(keySeq++, 'Technician'), model },
      undefined,
      true,
      false,
      gym
    );
    return captured.options!;
  };
  const hero = make('current_hero', 'kojiro-sakamoto', true);
  hero.onReady();
  const old = make('previous_rival', 'tane-whakatau', true);
  const legacy = make('legacy_non_gym', 'rocco', false);
  legacy.onReady();
  textures.exists.mockReturnValue(true);
  textures.get.mockReturnValue(canvasTex);
  retireGymSheets(scene, ['kojiro-sakamoto', 'tane-whakatau']);
  expect(textures.remove).not.toHaveBeenCalled();
  retireGymSheets(scene, ['kojiro-sakamoto', 'donato-trevino']);
  expect(textures.remove).toHaveBeenCalledExactlyOnceWith('previous_rival');
  const before = refresh.mock.calls.length;
  old.onPose(POSE.IDLE);
  old.onReady();
  old.onDone();
  expect(refresh).toHaveBeenCalledTimes(before);
  expect(wrestlerTextureReady('current_hero')).toBe(true);
  expect(wrestlerTextureReady('legacy_non_gym')).toBe(true);
});
