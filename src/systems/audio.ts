import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

const TRACKS: Record<string, string> = {
  bgm_dojo: 'assets/audio/bgm_dojo.mp3',
  bgm_battle: 'assets/audio/bgm_battle.mp3',
  bgm_boss: 'assets/audio/bgm_boss.mp3',
  sfx_bell: 'assets/audio/sfx_bell.wav',
  sfx_slam: 'assets/audio/sfx_slam.wav',
  sfx_hit: 'assets/audio/sfx_hit.wav',
  sfx_crowd_pop: 'assets/audio/sfx_crowd_pop.wav',
  sfx_menu_move: 'assets/audio/sfx_menu_move.wav',
  sfx_menu_confirm: 'assets/audio/sfx_menu_confirm.wav',
  sfx_timing_perfect: 'assets/audio/sfx_timing_perfect.wav',
  sfx_timing_miss: 'assets/audio/sfx_timing_miss.wav',
  sfx_train: 'assets/audio/sfx_train.wav',
  sfx_victory: 'assets/audio/sfx_victory.wav',
};

/** Fight music is fetched the first time a match asks for it, not at start: it is half a megabyte a track. */
const LATER = new Set(['bgm_battle', 'bgm_boss']);

class SoundSystem {
  private mgr: AudioManager;
  private loaded = false;
  private currentBgm: string | null = null;
  private unlocked = false;
  private fetched = new Set<string>();

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.42,
      sfxVolume: 0.78,
      muteStorageKey: 'suplex_saga_mute',
      defaultSfxMinGapMs: 40,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.mgr.load(Object.fromEntries(Object.entries(TRACKS).filter(([key]) => !LATER.has(key))));
  }

  /** Starts the download; the library holds a play of this track until it lands. A failed one is tried again. */
  private fetchLater(key: string): void {
    if (!LATER.has(key) || this.fetched.has(key)) return;
    this.fetched.add(key);
    void this.mgr.load({ [key]: TRACKS[key] }).then(({ failed }) => {
      if (failed.length) this.fetched.delete(key);
    });
  }

  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    this.mgr.unlock();
    if (this.currentBgm) {
      this.mgr.playBgm(this.currentBgm, { loop: true, fadeMs: 250 });
    }
  }

  playBgm(key: 'bgm_dojo' | 'bgm_battle' | 'bgm_boss'): void {
    this.fetchLater(key);
    if (this.currentBgm === key && this.unlocked) return;
    this.currentBgm = key;
    if (this.unlocked) {
      this.mgr.playBgm(key, { loop: true, fadeMs: 300 });
    }
  }

  stopBgm(): void {
    this.currentBgm = null;
    this.mgr.stopBgm();
  }

  playSfx(
    key:
      | 'sfx_bell'
      | 'sfx_slam'
      | 'sfx_hit'
      | 'sfx_crowd_pop'
      | 'sfx_menu_move'
      | 'sfx_menu_confirm'
      | 'sfx_timing_perfect'
      | 'sfx_timing_miss'
      | 'sfx_train'
      | 'sfx_victory',
    opts?: { volume?: number; rate?: number; jitter?: number }
  ): void {
    if (!this.unlocked) return;
    this.mgr.playSfx(key, opts);
  }

  toggleMute(): boolean {
    this.mgr.toggleMute();
    return this.mgr.isMuted();
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }
}

export const sound = new SoundSystem();
