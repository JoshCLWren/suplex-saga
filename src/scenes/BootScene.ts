import { ROOM_FLOORS } from '../data/rooms';
import Phaser from 'phaser';
import { DOLL_ASSETS, registerDollImage } from '../systems/paperDoll';
import { loadImage } from '../systems/loadImage';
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

    this.load.on('progress', (done: number) => this.game.events.emit('assets-progress', done * 0.6));
    this.load.spritesheet('referee', 'assets/sprites/doll/referee.webp', { frameWidth: 384, frameHeight: 384 });
    this.load.spritesheet('weapons', WEAPON_ART[1], { frameWidth: WEAPON_CELL, frameHeight: WEAPON_CELL });
    this.load.spritesheet('food', 'assets/sprites/doll/food.webp', { frameWidth: 192, frameHeight: 192 });
    this.load.spritesheet('manager_moves', 'assets/sprites/doll/manager_moves.webp', { frameWidth: MANAGER_CELL, frameHeight: MANAGER_CELL });
    this.load.spritesheet('manager_moves_alt', 'assets/sprites/doll/manager_moves_alt.webp', { frameWidth: MANAGER_CELL, frameHeight: MANAGER_CELL });

    this.load.image('arena_grocery', 'assets/backgrounds/arena_grocery.webp');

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

    void this.loadWrestlerArt().then(
      () => {
        this.scene.start('DojoScene');
        this.game.events.emit('assets-ready');
      },
      (error) => {
        console.error(error);
        this.game.events.emit('assets-failed');
      }
    );
  }

  /** The layers wrestlers are built from: kept as pictures, a few at a time, and never made textures. */
  private async loadWrestlerArt(): Promise<void> {
    const waiting = [...DOLL_ASSETS];
    let done = 0;
    const worker = async () => {
      for (let next = waiting.shift(); next; next = waiting.shift()) {
        const [key, url] = next;
        registerDollImage(key, await loadImage(url));
        this.game.events.emit('assets-progress', 0.6 + (0.4 * ++done) / DOLL_ASSETS.length);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }
}
