// The referee: where he stands and what he shows.
import type Phaser from 'phaser';
import type { RingGeometry } from './types';
import { REF, REFEREE_ASSET, REFEREE_TEXTURE, type RefereeFrame } from '../../data/refereeAsset';
import { LINEAR_FILTER } from '../../systems/characterRenderer';
import { referencePixelsToMetre } from '../three/modelScale';
import { refereeReflow, reflowCoordinateTween } from './refereeReflow';
import { INITIAL_REFEREE_WATCH, refereeWatchSpot, watchPair, type RefereeWatch } from './refereeWatch';

export { REF };

export class Referee {
  private referee: Phaser.GameObjects.Sprite;
  private ring?: RingGeometry;
  private watching: RefereeWatch = INITIAL_REFEREE_WATCH;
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

  layout(unit: number, ring?: RingGeometry): void {
    const old = this.ring;
    if (
      old &&
      ring &&
      (unit !== this.unit ||
        old.left !== ring.left ||
        old.right !== ring.right ||
        old.top !== ring.top ||
        old.bottom !== ring.bottom)
    ) {
      const map = refereeReflow(old, ring, this.unit, unit);
      const r = this.referee;
      r.setPosition(map.x(r.x), map.y(r.y));
      for (const tween of this.scene.tweens.getTweensOf(r)) {
        for (const datum of tween.data) {
          if (!('key' in datum)) continue;
          if (datum.key === 'x' || datum.key === 'y') reflowCoordinateTween(datum, map[datum.key]);
        }
      }
      if (r.depth < 1200) r.setDepth(25 + Math.round(r.y));
    }
    this.ring = ring;
    this.unit = unit;
    this.scaleAtFloor();
  }

  private scaleAtFloor(): void {
    const metre = this.ring?.refereeMetreAt?.(this.referee.y) ?? referencePixelsToMetre(this.unit);
    this.referee.setScale(metre / REFEREE_ASSET.pixelsPerMetre);
  }

  /** Move to see the exchange. A landed knockdown changes the next settled observation, not the count pose. */
  watch(g: RingGeometry, attackerX: number, targetX: number, checking = false): void {
    if (!g.interiorAt || !this.referee.visible) return;
    this.watching = watchPair(g, attackerX, targetX, checking);
    if (!checking) this.home(g);
  }

  /** Explicit count/hold/cheat calls replace a pending ordinary knockdown check. */
  endWatchCheck(): void {
    this.watching = { ...this.watching, checking: false };
  }

  /** A recovered wrestler is no longer being checked; do not crouch through the next exchange. */
  standAfterRecovery(g: RingGeometry): void {
    if (!this.watching.checking) return;
    this.endWatchCheck();
    this.home(g);
  }

  home(g: RingGeometry, ms = 320): void {
    if (!g.interiorAt) {
      void this.to((g.left + g.right) / 2, g.top + (g.bottom - g.top) * 0.06, REF.STAND, ms);
      return;
    }
    const { x, y, faceLeft } = refereeWatchSpot(g, this.unit, this.watching);
    const frame = this.watching.checking ? REF.CROUCH : REF.STAND;
    // Turning to watch from the same spot is not a walk animation.
    const duration = Math.hypot(x - this.referee.x, y - this.referee.y) < 2 ? 0 : ms;
    void this.to(x, y, frame, duration, faceLeft);
  }

  to(x: number, y: number, frame: RefereeFrame, ms = 320, faceLeft = false): Promise<void> {
    const r = this.referee;
    this.scene.tweens.killTweensOf(r);
    r.setDepth(25 + Math.round(y));
    if (ms <= 0) {
      r.setPosition(x, y).setFrame(frame).setFlipX(faceLeft);
      this.scaleAtFloor();
      return Promise.resolve();
    }
    r.setFrame(REF.WALK).setFlipX(x < r.x);
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: r,
        x,
        y,
        duration: ms,
        onUpdate: () => this.scaleAtFloor(),
        onComplete: () => {
          r.setFrame(frame).setFlipX(faceLeft);
          this.scaleAtFloor();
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
