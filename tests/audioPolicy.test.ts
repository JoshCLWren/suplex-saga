import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { audioToggleUi, GAME_AUDIO_ENABLED } from '../src/systems/audioPolicy';

const { createAudio, manager } = vi.hoisted(() => {
  const manager = {
    load: vi.fn(async () => ({ loaded: [], failed: [] })),
    unlock: vi.fn(async () => {}),
    playBgm: vi.fn(),
    playSfx: vi.fn(),
    stopBgm: vi.fn(),
    toggleMute: vi.fn(),
    isMuted: vi.fn(() => false),
  };
  return { manager, createAudio: vi.fn(() => manager) };
});
vi.mock('@pillowfort/web-kit/audio', () => ({ createAudio }));

import { sound, SoundSystem } from '../src/systems/audio';

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllGlobals());

test('temporary game suspension never creates or calls audio, even for an existing unmuted preference', async () => {
  const storage = { getItem: vi.fn(() => 'false'), setItem: vi.fn(), removeItem: vi.fn() };
  vi.stubGlobal('localStorage', storage);
  expect(GAME_AUDIO_ENABLED).toBe(false);
  for (const system of [sound, new SoundSystem()]) {
    await system.init();
    system.playBgm('bgm_dojo');
    system.unlock();
    system.playSfx('sfx_menu_confirm');
    system.playBgm('bgm_battle');
    system.playSfx('sfx_bell');
    system.playSfx('sfx_slam', { volume: 0.6, rate: 1.2 });
    system.playSfx('sfx_hit');
    system.playSfx('sfx_crowd_pop');
    system.playSfx('sfx_victory');
    system.stopBgm();
    expect(system.toggleMute()).toBe(true);
    expect(system.isMuted()).toBe(true);
  }
  expect(createAudio).not.toHaveBeenCalled();
  for (const fn of Object.values(manager)) expect(fn).not.toHaveBeenCalled();
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(storage.removeItem).not.toHaveBeenCalled();
});

test('one switch restores original audio manager, tracks, looping music, effects and preference key', async () => {
  const system = new SoundSystem(true);
  expect(createAudio).toHaveBeenCalledExactlyOnceWith({
    bgmVolume: 0.42,
    sfxVolume: 0.78,
    muteStorageKey: 'suplex_saga_mute',
    defaultSfxMinGapMs: 40,
  });
  await system.init();
  await system.init();
  expect(manager.load).toHaveBeenCalledTimes(1);
  expect(manager.load).toHaveBeenCalledWith(
    expect.objectContaining({
      bgm_dojo: 'assets/audio/bgm_dojo.mp3',
      bgm_battle: 'assets/audio/bgm_battle.mp3',
      sfx_bell: 'assets/audio/sfx_bell.wav',
      sfx_slam: 'assets/audio/sfx_slam.wav',
      sfx_hit: 'assets/audio/sfx_hit.wav',
    })
  );
  system.playBgm('bgm_dojo');
  system.playSfx('sfx_hit');
  expect(manager.playBgm).not.toHaveBeenCalled();
  expect(manager.playSfx).not.toHaveBeenCalled();
  system.unlock();
  system.unlock();
  expect(manager.unlock).toHaveBeenCalledTimes(1);
  expect(manager.playBgm).toHaveBeenCalledWith('bgm_dojo', { loop: true, fadeMs: 250 });
  system.playBgm('bgm_battle');
  expect(manager.playBgm).toHaveBeenCalledWith('bgm_battle', { loop: true, fadeMs: 300 });
  system.playSfx('sfx_hit', { rate: 1.2 });
  expect(manager.playSfx).toHaveBeenCalledWith('sfx_hit', { rate: 1.2 });
  system.stopBgm();
  expect(manager.stopBgm).toHaveBeenCalledTimes(1);
  system.toggleMute();
  expect(manager.toggleMute).toHaveBeenCalledTimes(1);
});

test('disabled speaker accurately reports global suspension; restored policy retains normal mute control', () => {
  expect(audioToggleUi(false)).toEqual({ disabled: true, label: 'Sound temporarily disabled', icon: '🔇' });
  expect(audioToggleUi(true)).toEqual({ disabled: true, label: 'Sound temporarily disabled', icon: '🔇' });
  expect(audioToggleUi(false, true)).toEqual({ disabled: false, label: 'Turn sound off', icon: '🔊' });
  expect(audioToggleUi(true, true)).toEqual({ disabled: false, label: 'Turn sound on', icon: '🔇' });
});
