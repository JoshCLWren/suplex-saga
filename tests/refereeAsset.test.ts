import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  REF,
  REFEREE_ASSET,
  REFEREE_TEXTURE,
  REF_COUNT_ARC,
  REF_GAIT,
  refereeFramesReady,
} from '../src/data/refereeAsset';
import { REFEREE_POSES } from '../src/scenes/three/refereePoses';
import { preloadReferee, refereeReady } from '../src/scenes/battle/refereeAsset';

const sha8 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex').slice(0, 8);

describe('Darius Mistry, the game’s official', () => {
  it('ships the content-versioned native Draco skin and embedded PBR materials, plus lossless full-size atlas', () => {
    const model = readFileSync(REFEREE_ASSET.model);
    expect(REFEREE_ASSET.model).toContain('.' + sha8(model) + '.glb');
    expect(model.subarray(0, 4).toString()).toBe('glTF');
    const doc: unknown = JSON.parse(model.subarray(20, 20 + model.readUInt32LE(12)).toString());
    expect(doc).toMatchObject({
      extensionsRequired: expect.arrayContaining(['KHR_draco_mesh_compression', 'EXT_texture_webp']),
      images: [{ bufferView: 0 }, { bufferView: 1 }, { bufferView: 2 }],
      materials: [{ normalTexture: {}, occlusionTexture: {}, pbrMetallicRoughness: { baseColorTexture: {} } }],
      skins: [{ joints: expect.any(Array) }],
    });
    const atlas = readFileSync(REFEREE_ASSET.sheet);
    expect(REFEREE_ASSET.sheet).toContain('.referee-' + sha8(atlas) + '.png');
    expect(atlas.subarray(1, 4).toString()).toBe('PNG');
    expect(atlas.readUInt32BE(16)).toBe(REFEREE_ASSET.cell * REFEREE_ASSET.columns);
    expect(atlas.readUInt32BE(20)).toBe(REFEREE_ASSET.cell * REFEREE_ASSET.rows);
  });

  it('keeps all eight established frame IDs and distinct high/low hand count gestures', () => {
    expect(Object.values(REF)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(Object.keys(REFEREE_POSES)).toHaveLength(8);
    const raised = REFEREE_POSES[REF.HAND_UP];
    const slap = REFEREE_POSES[REF.SLAP];
    expect(raised.legL).toEqual(slap.legL);
    expect(raised.legR).toEqual(slap.legR);
    expect(raised.lean).toEqual(slap.lean);
    expect(raised.armR[1][1]).toBeGreaterThan(0);
    expect(slap.armR[1][1]).toBeLessThan(0);
    expect(refereeFramesReady((frame) => frame !== String(REF.SLAP))).toBe(false);
    expect(refereeFramesReady((frame) => frame !== String(REF_COUNT_ARC[2]))).toBe(false);
    expect(refereeFramesReady((frame) => frame !== String(REF_GAIT.frames[4]))).toBe(false);
    expect(refereeFramesReady(() => true)).toBe(true);
  });

  it('loads only the referee atlas once per texture manager, and never the old art or large GLB at title', () => {
    const spritesheet = vi.fn();
    const exists = vi.fn(() => false);
    const scene = { textures: { exists }, load: { spritesheet } };
    Reflect.apply(preloadReferee, undefined, [scene]);
    expect(spritesheet).toHaveBeenCalledExactlyOnceWith(REFEREE_TEXTURE, REFEREE_ASSET.sheet, {
      frameWidth: REFEREE_ASSET.cell,
      frameHeight: REFEREE_ASSET.cell,
    });
    exists.mockReturnValue(true);
    Reflect.apply(preloadReferee, undefined, [scene]);
    expect(spritesheet).toHaveBeenCalledTimes(1);
  });

  it('fails closed on a missing/incomplete atlas, removing only the damaged official cache for retry', () => {
    const exists = vi.fn(() => false);
    const get = vi.fn(() => ({ has: (name: string) => name !== String(REF.SLAP) }));
    const remove = vi.fn();
    const textures = { exists, get, remove };
    const ready = () => Reflect.apply(refereeReady, undefined, [textures]);
    expect(ready()).toBe(false);
    expect(get).not.toHaveBeenCalled();
    exists.mockReturnValue(true);
    expect(ready()).toBe(false);
    expect(remove).toHaveBeenCalledExactlyOnceWith(REFEREE_TEXTURE);
    get.mockReturnValue({ has: () => true });
    expect(ready()).toBe(true);
  });
});
