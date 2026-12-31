// The referee: where he stands and what he shows.
import type Phaser from 'phaser';
import type { RingGeometry } from './types';
import { REF, REFEREE_ASSET, REFEREE_TEXTURE, type RefereeFrame } from '../../data/refereeAsset';
import { LINEAR_FILTER } from '../../systems/characterRenderer';
import { referencePixelsToMetre } from '../three/modelScale';

export { REF };

export class Referee {
  private referee: Phaser.GameObjects.Sprite;
  /** The height of a man on screen, which sizes him. */
  unit = 80;

  constructor(private scene: Phaser.Scene) {
    scene.textures.get(REFEREE_TEXTURE).setFilter(LINEAR_FILTER);
    this.referee = scene.add.sprite(0, 0, REFEREE_TEXTURE, REF.STAND).setOrigin(0.5, REFEREE_ASSET.feet).setDepth(22);
  }

  /** He works matches in a ring. Outside one he is not there at all. */
  show(on: boolean): void {
    this.referee.setVisible(on);
  }

  layout(unit: number): void {
    this.unit = unit;
    this.referee.setScale(referencePixelsToMetre(unit) / REFEREE_ASSET.pixelsPerMetre);
  }

  home(g: RingGeometry, ms = 320): void {
    this.to((g.left + g.right) / 2, g.top + (g.bottom - g.top) * 0.06, REF.STAND, ms);
  }

  to(x: number, y: number, frame: RefereeFrame, ms = 320, faceLeft = false): Promise<void> {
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

  shows(frame: RefereeFrame, faceLeft?: boolean, depth?: number): void {
    this.referee.setFrame(frame);
    if (faceLeft !== undefined) this.referee.setFlipX(faceLeft);
    if (depth !== undefined) this.referee.setDepth(depth);
  }

  get x(): number {
    return this.referee.x;
  }
}
