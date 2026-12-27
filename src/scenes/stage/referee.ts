// The referee: where he stands and what he shows.
import type Phaser from 'phaser';
import type { RingGeometry } from './types';

/** Painted referee, one 384px cell per pose. */
export const REF = { STAND: 0, WALK: 1, CROUCH: 2, HAND_UP: 3, SLAP: 4, POINT: 5, WAVE: 6, RAISE: 7 } as const;

const REF_FEET = 362 / 384;
const REF_STANDING_PX = 299;

export class Referee {
  private referee: Phaser.GameObjects.Sprite;
  /** The height of a man on screen, which sizes him. */
  unit = 80;

  constructor(private scene: Phaser.Scene) {
    this.referee = scene.add.sprite(0, 0, 'referee', REF.STAND).setOrigin(0.5, REF_FEET).setDepth(22);
  }

  /** He works matches in a ring. Outside one he is not there at all. */
  show(on: boolean): void {
    this.referee.setVisible(on);
  }

  layout(unit: number): void {
    this.unit = unit;
    this.referee.setScale((unit * 0.97) / REF_STANDING_PX);
  }

  home(g: RingGeometry, ms = 320): void {
    this.to((g.left + g.right) / 2, g.top + (g.bottom - g.top) * 0.06, REF.STAND, ms);
  }

  to(x: number, y: number, frame: number, ms = 320, faceLeft = false): Promise<void> {
    const r = this.referee;
    this.scene.tweens.killTweensOf(r);
    r.setDepth(25 + Math.round(y));
    if (ms <= 0) {
      r.setPosition(x, y).setFrame(frame).setFlipX(faceLeft);
      return Promise.resolve();
    }
    r.setFrame(REF.WALK).setFlipX(x < r.x);
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: r,
        x,
        y,
        duration: ms,
        onComplete: () => {
          r.setFrame(frame).setFlipX(faceLeft);
          resolve();
        },
      });
    });
  }

  shows(frame: number, faceLeft?: boolean, depth?: number): void {
    this.referee.setFrame(frame);
    if (faceLeft !== undefined) this.referee.setFlipX(faceLeft);
    if (depth !== undefined) this.referee.setDepth(depth);
  }

  get x(): number {
    return this.referee.x;
  }
}
