import Phaser from 'phaser';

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

    // Wrestler 4x1 battle/pose spritesheets (2048x512 -> 512x512 frames)
    this.load.spritesheet('rocco', 'assets/sprites/rocco_sheet_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('tessa', 'assets/sprites/tessa_sheet_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('kaito', 'assets/sprites/kaito_sheet_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('bruno', 'assets/sprites/bruno_sheet_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('rival_indie', 'assets/sprites/rival_indie_sheet_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('rival_warehouse', 'assets/sprites/rival_warehouse_sheet_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('rival_champion', 'assets/sprites/rival_champion_sheet_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });

    // Dojo props & icons
    this.load.image('prop_ring', 'assets/sprites/prop_ring.png');
    this.load.image('prop_heavy_bag', 'assets/sprites/prop_heavy_bag.png');
    this.load.image('prop_squat_rack', 'assets/sprites/prop_squat_rack.png');
    this.load.image('prop_belt', 'assets/sprites/prop_belt.png');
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

    this.scene.start('DojoScene');
    this.game.events.emit('assets-ready');
  }
}
