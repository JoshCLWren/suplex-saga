import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OPEN_POOL, PACKED_POOL } from '../src/data/openPool';
import { SOURCE_QUALITY_MODELS, sourceQualityModel, sourceQualityPortrait } from '../src/data/sourceQualityModels';
import { FIRST_GYM_POOL, FIRST_GYM_STARTERS } from '../src/data/firstGym';
import { manBytes } from '../src/scenes/three/menPacks';

afterEach(() => vi.unstubAllGlobals());

describe('source-quality game assets', () => {
  it('keeps the original packed offsets and appends only new identities and preserves old packed offsets', () => {
    expect(PACKED_POOL).toHaveLength(421);
    expect(OPEN_POOL.slice(0, PACKED_POOL.length)).toEqual(PACKED_POOL);
    const packed = new Set(PACKED_POOL.map(([id]) => id));
    expect(OPEN_POOL.slice(PACKED_POOL.length)).toEqual(
      SOURCE_QUALITY_MODELS.filter(({ id }) => !packed.has(id)).map(({ id, name, cell }) => [id, name, cell])
    );
    expect(OPEN_POOL.slice(PACKED_POOL.length, PACKED_POOL.length + 2)).toEqual([
      ['kojiro-sakamoto', 'Kojiro Sakamoto', -1],
      ['tane-whakatau', 'Tane Whakatau', -2],
    ]);
    expect(new Set(OPEN_POOL.map(([id]) => id)).size).toBe(OPEN_POOL.length);
    expect(FIRST_GYM_POOL.map(([id]) => id)).toEqual(SOURCE_QUALITY_MODELS.map(({ id }) => id));
    expect(new Set(SOURCE_QUALITY_MODELS.map(({ cell }) => cell)).size).toBe(SOURCE_QUALITY_MODELS.length);
    expect(FIRST_GYM_STARTERS.map(([id]) => id)).toEqual(['kojiro-sakamoto', 'tane-whakatau']);
    for (const id of ['esteban-cienfuegos', 'lazaro-echevarria', 'gareth-pembridge', 'haoran-deng']) {
      const row = PACKED_POOL.find(([packed]) => packed === id);
      if (!row) throw Error('Missing original packed model ' + id);
      expect(OPEN_POOL.find(([model]) => model === id)).toEqual(row);
      const full = sourceQualityModel(id);
      expect(full?.cell).toBe(row[2]);
      expect(sourceQualityPortrait(row[2])).toBe(full?.portrait);
    }
  });

  it('ships the actual embedded game-use files at content-versioned paths', () => {
    for (const { model, portrait, gymSheet } of SOURCE_QUALITY_MODELS) {
      const bytes = readFileSync(model);
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 8);
      expect(model).toContain('.' + hash + '.glb');
      expect(bytes.subarray(0, 4).toString()).toBe('glTF');
      // Official native Draco models vary in file size; hash and native material/skin are the contract.
      expect(bytes.length).toBeGreaterThan(4_000_000);
      const document: unknown = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
      expect(document).toMatchObject({
        images: [{ bufferView: 0 }, { bufferView: 1 }, { bufferView: 2 }],
        materials: [{ normalTexture: {}, occlusionTexture: {}, pbrMetallicRoughness: { baseColorTexture: {} } }],
      });
      const face = readFileSync(portrait);
      expect(face.subarray(8, 12).toString()).toBe('WEBP');
      const sheet = readFileSync(gymSheet);
      expect(sheet.subarray(1, 4).toString()).toBe('PNG');
      expect(sheet.readUInt32BE(16)).toBe(2048);
      expect(sheet.readUInt32BE(20)).toBe(2464);
      expect(gymSheet).toContain('.gym-' + createHash('sha256').update(sheet).digest('hex').slice(0, 8) + '.png');
    }
  });

  it('loads only the requested individual model, with no packed-neighbour request', async () => {
    const fetchModel = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    vi.stubGlobal('fetch', fetchModel);
    for (const { id, model } of SOURCE_QUALITY_MODELS) {
      expect(new Uint8Array(await manBytes(id))).toEqual(new Uint8Array([1, 2, 3]));
      expect(fetchModel).toHaveBeenLastCalledWith(model);
    }
    expect(fetchModel).toHaveBeenCalledTimes(SOURCE_QUALITY_MODELS.length);
  });

  it('retries the exact source asset once after a temporary failure, without a fallback', async () => {
    const fetchModel = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(new Uint8Array([9])));
    vi.stubGlobal('fetch', fetchModel);
    expect(new Uint8Array(await manBytes('esteban-cienfuegos'))).toEqual(new Uint8Array([9]));
    expect(fetchModel).toHaveBeenCalledTimes(2);
    expect(fetchModel.mock.calls).toEqual([
      [sourceQualityModel('esteban-cienfuegos')?.model],
      [sourceQualityModel('esteban-cienfuegos')?.model],
    ]);
  });
  it('rejects a persistent source transfer failure, then allows a fresh request', async () => {
    const fetchModel = vi
      .fn()
      .mockRejectedValueOnce(new Error('disconnected'))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(new Uint8Array([9])));
    vi.stubGlobal('fetch', fetchModel);
    await expect(manBytes('esteban-cienfuegos')).rejects.toThrow('503');
    expect(fetchModel).toHaveBeenCalledTimes(2);
    expect(new Uint8Array(await manBytes('esteban-cienfuegos'))).toEqual(new Uint8Array([9]));
    expect(fetchModel).toHaveBeenCalledTimes(3);
  });
});
