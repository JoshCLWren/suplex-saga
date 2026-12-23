import Phaser from 'phaser';
import { DOLL_ASSETS, registerDollImage } from '../systems/paperDoll';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    // Backgrounds
    this.load.image('dojo_floor', 'assets/backgrounds/dojo_floor.png');
    this.load.image('arena_indie', 'assets/backgrounds/arena_indie.png');
    this.load.image('arena_warehouse', 'assets/backgrounds/arena_warehouse.png');
    this.load.image('arena_stadium', 'assets/backgrounds/arena_stadium.png');

    // Painted wrestler layers, dressed per wrestler at runtime
    DOLL_ASSETS.forEach(([key, url]) => this.load.image(key, url));

    // Dojo props & icons
    this.load.image('prop_ring', 'assets/sprites/prop_ring.png');
    this.load.image('prop_heavy_bag', 'assets/sprites/prop_heavy_bag.png');
    this.load.image('prop_squat_rack', 'assets/sprites/prop_squat_rack.png');
    this.load.image('prop_belt', 'assets/sprites/prop_belt.png');
  }

  create(): void {
    DOLL_ASSETS.forEach(([key]) => {
      registerDollImage(key, this.textures.get(key).getSourceImage() as HTMLImageElement);
    });

    // Create reusable 8x8 pixel particle texture if not already present
    if (!this.textures.exists('px_spark')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 8, 8);
      g.generateTexture('px_spark', 8, 8);
      g.destroy();
    }

    this.scene.start('DojoScene');
    this.game.events.emit('assets-ready');
  }
}
