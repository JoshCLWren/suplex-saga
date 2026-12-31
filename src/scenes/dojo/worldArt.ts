import type Phaser from 'phaser';
import { ROOM_FLOORS } from '../../data/rooms';

/** The legacy world switches rooms synchronously. Load its complete art only when entering that scene. */
export function preloadWorldArt(scene: Pick<Phaser.Scene, 'textures' | 'load'>): void {
  const image = (key: string, file: string) => {
    if (!scene.textures.exists(key)) scene.load.image(key, file);
  };
  for (const room of Object.keys(ROOM_FLOORS)) {
    image(`room_${room}`, `assets/backgrounds/room_${room}.webp`);
  }
  for (const key of ['prop_ring', 'prop_heavy_bag', 'prop_squat_rack', 'prop_belt']) {
    image(key, `assets/sprites/${key}.png`);
  }
}
