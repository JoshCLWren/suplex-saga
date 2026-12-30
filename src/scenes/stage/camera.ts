// The camera: the whole ring until something happens, then in on it.
import type Phaser from 'phaser';
import { middle } from './place';
import { clamp, type Playing } from './types';

export class StageCamera {
  /** The part of the screen between the health bars and the menu. */
  view: {
    top: number;
    bottom: number;
    width: number;
    backdrop?: { src: string; left: number; top: number; width: number; height: number };
  } = { top: 0, bottom: 1, width: 1 };
  private cam = { z: 1, x: 0, y: 0 };
  private camGoal: { x: number; y: number; z: number } | null = null;

  constructor(
    private scene: Phaser.Scene,
    private manHeight: () => number
  ) {}

  get zoom(): number {
    return this.cam.z;
  }

  /** Whether it is pushed in on something, or on its way there. */
  get aiming(): boolean {
    return this.camGoal !== null;
  }

  /** Pushes in on a spot, or on nothing to show the whole ring again. */
  focus(at: { x: number; y: number; spread?: number; minZoom?: number; height?: number } | null): void {
    if (!at) {
      this.camGoal = null;
      return;
    }
    const { top, bottom, width } = this.view;
    const close = clamp((0.56 * (bottom - top)) / this.manHeight(), 1.1, 2.3);
    const wide = (width * 0.94) / Math.max(1, (at.spread ?? 0) + this.manHeight() * 2);
    const tall = at.height ? ((bottom - top) * 0.92) / at.height : close;
    this.camGoal = { x: at.x, y: at.y, z: clamp(Math.min(wide, tall), at.minZoom ?? 1, close) };
  }

  follow(m: Playing): void {
    const a = middle(m.attacker);
    const d = middle(m.target);
    this.focus({ x: (a.x + d.x) / 2, y: (a.y + d.y) / 2, spread: Math.abs(a.x - d.x) });
  }

  update(dtMs: number): void {
    const { top, bottom, width } = this.view;
    const sx = width / 2;
    const sy = (top + bottom) / 2;
    const goal = this.camGoal ?? { x: sx, y: sy, z: 1 };
    const k = 1 - Math.exp(-dtMs / (this.camGoal ? 150 : 210));
    const c = this.cam;
    c.z += (goal.z - c.z) * k;
    c.x += (goal.x - c.x) * k;
    c.y += (goal.y - c.y) * k;
    if (!this.camGoal && Math.abs(c.z - 1) < 0.004) Object.assign(c, { z: 1, x: sx, y: sy });
    const x = c.z < 1 ? sx : clamp(c.x, width / 2 / c.z, width - width / 2 / c.z);
    const y = Math.min(c.y, bottom - (bottom - sy) / c.z);
    const main = this.scene.cameras.main;
    main.setZoom(c.z);
    main.setScroll(
      x - main.width / 2 - (sx - main.width / 2) / c.z,
      y - main.height / 2 - (sy - main.height / 2) / c.z
    );
  }
}
