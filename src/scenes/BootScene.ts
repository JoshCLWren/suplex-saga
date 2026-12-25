import { ROOM_FLOORS } from '../data/rooms';
import Phaser from 'phaser';
import { DOLL_ASSETS, registerDollImage } from '../systems/paperDoll';
import { MANAGER_CELL } from './Ringside';
import { WEAPON_ART, WEAPON_CELL } from '../systems/weaponArt';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    // Backgrounds
    for (const room of Object.keys(ROOM_FLOORS)) {
      this.load.image(`room_${room}`, `assets/backgrounds/room_${room}.webp`);
    }
    this.load.image('arena_indie', 'assets/backgrounds/ring_indie_bare.webp');
    this.load.image('arena_warehouse', 'assets/backgrounds/ring_warehouse_bare.webp');
    this.load.image('arena_stadium', 'assets/backgrounds/ring_stadium_bare.webp');
    this.load.image('arena_street', 'assets/backgrounds/arena_street.webp');
    for (const ring of ['indie', 'warehouse', 'stadium']) {
      this.load.image(`ringside_${ring}`, `assets/backgrounds/ringside_${ring}.webp`);
      this.load.image(`arena_${ring}_ropes`, `assets/backgrounds/arena_${ring}_ropes.webp`);
      this.load.image(`arena_${ring}_back`, `assets/backgrounds/arena_${ring}_back.webp`);
      this.load.image(`arena_${ring}_posts`, `assets/backgrounds/arena_${ring}_posts.webp`);
    }
    for (const ring of ['warehouse', 'stadium']) {
      this.load.image(`arena_${ring}_front`, `assets/backgrounds/arena_${ring}_front.webp`);
    }

    // Painted wrestler layers, dressed per wrestler at runtime
    DOLL_ASSETS.forEach(([key, url]) => this.load.image(key, url));
    this.load.spritesheet('referee', 'assets/sprites/doll/referee.webp', { frameWidth: 384, frameHeight: 384 });
    this.load.spritesheet('weapons', WEAPON_ART[1], { frameWidth: WEAPON_CELL, frameHeight: WEAPON_CELL });
    this.load.spritesheet('manager_moves', 'assets/sprites/doll/manager_moves.webp', { frameWidth: MANAGER_CELL, frameHeight: MANAGER_CELL });
    this.load.spritesheet('manager_moves_alt', 'assets/sprites/doll/manager_moves_alt.webp', { frameWidth: MANAGER_CELL, frameHeight: MANAGER_CELL });

    // Dojo props & icons
    this.load.image('prop_ring', 'assets/sprites/prop_ring.png');
    this.load.image('prop_heavy_bag', 'assets/sprites/prop_heavy_bag.png');
    this.load.image('prop_squat_rack', 'assets/sprites/prop_squat_rack.png');
    this.load.image('prop_belt', 'assets/sprites/prop_belt.png');
  }

  create(): void {
    DOLL_ASSETS.forEach(([key]) => {
      registerDollImage(key, this.textures.get(key).getSourceImage() as HTMLImageElement);
      // These are only source art for building wrestlers. Left as textures they also sit on the graphics
      // chip, hundreds of MB that a phone browser answers by reloading the page.
      this.textures.remove(key);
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
