import { beforeEach, describe, expect, it, vi } from 'vitest';

const load = vi.fn(async (tracks: Record<string, string>) => ({ loaded: Object.keys(tracks), failed: [] as string[] }));
vi.mock('@pillowfort/web-kit/audio', () => ({
  createAudio: () => ({ load, playBgm: () => {}, stopBgm: () => {}, unlock: () => {} }),
}));

const fresh = async () => (await import('../src/systems/audio')).sound;
const asked = () => load.mock.calls.map(([tracks]) => Object.keys(tracks));

describe('when music is downloaded', () => {
  beforeEach(() => {
    load.mockClear();
    vi.resetModules();
  });

  it('leaves the fight music out of the start-up download', async () => {
    await (await fresh()).init();
    expect(asked()[0]).toContain('bgm_dojo');
    expect(asked()[0]).not.toContain('bgm_battle');
    expect(asked()[0]).not.toContain('bgm_boss');
  });

  it('downloads a fight track once, the first time a match plays it', async () => {
    const sound = await fresh();
    sound.playBgm('bgm_boss');
    sound.playBgm('bgm_dojo');
    sound.playBgm('bgm_boss');
    expect(asked()).toEqual([['bgm_boss']]);
  });

  it('tries a failed download again at the next match', async () => {
    load.mockResolvedValueOnce({ loaded: [], failed: ['bgm_battle'] });
    const sound = await fresh();
    sound.playBgm('bgm_battle');
    await Promise.resolve();
    sound.playBgm('bgm_dojo');
    sound.playBgm('bgm_battle');
    expect(asked()).toEqual([['bgm_battle'], ['bgm_battle']]);
  });
});
