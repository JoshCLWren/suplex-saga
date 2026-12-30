import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModelMoves } from '../src/scenes/stage/modelMove';
import { pairScene } from '../src/scenes/three/pairRenderer';

vi.mock('../src/scenes/three/pairRenderer', () => ({
  PAIR_W: 100,
  PAIR_H: 100,
  PAIR_FLOOR: 1,
  PX_PER_METRE: 25,
  pairScene: vi.fn(),
}));

function battle() {
  // ModelMoves owns its canvas; the texture registry, like Phaser's, outlives a scene.
  const textures = new Map<string, { getSourceImage: () => object }>();
  const canvas = { width: 0, height: 0 };
  vi.stubGlobal('document', { createElement: () => canvas });
  const stage = Reflect.construct(ModelMoves, [
    {
      textures: {
        exists: (key: string) => textures.has(key),
        get: (key: string) => textures.get(key),
        remove: (key: string) => textures.delete(key),
      },
    },
  ]);
  textures.set('model_pair', { getSourceImage: () => canvas });
  textures.set('ring_3d', { getSourceImage: () => ({}) });
  return { stage, textures, canvas };
}

describe('repeat battle teardown', () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it('disposes active/held clones once, releases only its own pair canvas and never resumes cancelled work', () => {
    const { stage, textures, canvas } = battle();
    const active = { dispose: vi.fn() };
    const held = { dispose: vi.fn() };
    const resolve = vi.fn();
    Reflect.set(stage, 'now', { scene: active, resolve });
    Reflect.set(stage, 'held', { scene: held, resolve });
    stage.dispose();
    stage.dispose();
    expect(active.dispose).toHaveBeenCalledTimes(1);
    expect(held.dispose).toHaveBeenCalledTimes(1);
    expect(resolve).not.toHaveBeenCalled();
    expect(textures.has('model_pair')).toBe(false);
    expect(textures.has('ring_3d')).toBe(true);
    expect(canvas.width).toBe(1);
    expect(canvas.height).toBe(1);
    expect(stage.playing).toBe(false);
  });

  it('does not dispose a settled scene twice, or remove another scene’s texture', () => {
    const { stage, textures } = battle();
    const dispose = vi.fn();
    const settled = { scene: { dispose } };
    Reflect.apply(Reflect.get(ModelMoves.prototype, 'release'), stage, [settled]);
    Reflect.set(stage, 'now', settled);
    const newer = { getSourceImage: () => ({}) };
    textures.set('model_pair', newer);
    stage.dispose();
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(textures.get('model_pair')).toBe(newer);
  });

  it('releases a clone that finishes loading after the battle stopped', async () => {
    const { stage, textures } = battle();
    const dispose = vi.fn();
    let loaded: (value: unknown) => void = () => {};
    Reflect.apply(Reflect.get(pairScene, 'mockImplementation'), pairScene, [
      () => new Promise((resolve) => (loaded = resolve)),
    ]);
    const played = vi.fn();
    const sprite = {};
    void stage
      .play(
        {
          attacker: { sprite, appearance: { model: 'a' } },
          target: { sprite, appearance: { model: 'b' } },
          move: { id: 'x' },
          outcome: 'land',
        },
        {}
      )
      .then(played);
    stage.dispose();
    loaded({ dispose });
    await vi.waitFor(() => expect(dispose).toHaveBeenCalledTimes(1));
    expect(played).not.toHaveBeenCalled();
    expect(textures.has('model_pair')).toBe(false);
  });
});
