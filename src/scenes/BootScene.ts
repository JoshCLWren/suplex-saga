import Phaser from 'phaser';
import { WEAPON_ART, WEAPON_CELL } from '../systems/weaponArt';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    // The first gym is a lobby plus a native wrestling match. Venue art loads with the booked bout,
    // and the old world rooms/props only when actually entering the map.
    this.load.on('progress', (done: number) => this.game.events.emit('assets-progress', done));
    this.load.spritesheet('weapons', WEAPON_ART[1], { frameWidth: WEAPON_CELL, frameHeight: WEAPON_CELL });
  }

  create(): void {
    // Create reusable 8x8 pixel particle texture if not already present
    if (!this.textures.exists('px_spark')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 8, 8);
      g.generateTexture('px_spark', 8, 8);
      g.destroy();
    }

    // The title must not start a random map or enqueue its model sheets. Painted doll layers are
    // only read by dormant world contest/legacy painted-pair features, loaded there on demand.
    this.scene.stop();
    this.game.events.emit(this.textures.exists('weapons') ? 'assets-ready' : 'assets-failed');
  }
}
