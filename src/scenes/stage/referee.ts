// The referee: where he stands and what he shows.
import type Phaser from 'phaser';
import type { RingGeometry } from './types';
import { REF, REFEREE_ASSET, REFEREE_TEXTURE, REF_DESCENT, type RefereeFrame } from '../../data/refereeAsset';
import { LINEAR_FILTER } from '../../systems/characterRenderer';
import { refereeCountKeys, refereeGaitFrame, REF_WALK_METRES_PER_SECOND } from './refereeMotion';
import { referencePixelsToMetre } from '../three/modelScale';
import { refereeReflow, reflowCoordinateTween } from './refereeReflow';
import { INITIAL_REFEREE_WATCH, refereeWatchSpot, watchPair, type RefereeWatch } from './refereeWatch';

export { REF };

type RefTravel = {
  x: number;
  y: number;
  startX: number;
  startY: number;
  frame: RefereeFrame;
  faceLeft: boolean;
  watch: boolean;
  resolve: () => void;
};

export class Referee {
  private referee: Phaser.GameObjects.Sprite;
  private ring?: RingGeometry;
  private travel?: RefTravel;
  private countTimers: Phaser.Time.TimerEvent[] = [];
  private countEpoch = 0;
  private currentPose: RefereeFrame = REF.STAND;
  private watching: RefereeWatch = INITIAL_REFEREE_WATCH;
  /** The height of a man on screen, which sizes him. */
  unit = 80;

  constructor(private scene: Phaser.Scene) {
    scene.textures.get(REFEREE_TEXTURE).setFilter(LINEAR_FILTER);
    this.referee = scene.add.sprite(0, 0, REFEREE_TEXTURE, REF.STAND).setOrigin(0.5, REFEREE_ASSET.feet).setDepth(22);
  }

  /** He works matches in a ring. Outside one he is not there at all. */
  show(on: boolean): void {
    if (!on) {
      this.cancelTravel();
      this.cancelCount();
    }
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
      if (this.travel)
        Object.assign(this.travel, {
          x: map.x(this.travel.x),
          y: map.y(this.travel.y),
          startX: map.x(this.travel.startX),
          startY: map.y(this.travel.startY),
        });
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

  private metreAt(y: number): number {
    return this.ring?.refereeMetreAt?.(y) ?? referencePixelsToMetre(this.unit);
  }

  private distanceMetres(x: number, y: number, x2: number, y2: number): number {
    const metre = this.metreAt((y + y2) / 2);
    const z = this.ring?.nativeDepth;
    return Math.hypot((x2 - x) / metre, z ? z.at(y2) - z.at(y) : (y2 - y) / metre);
  }

  private cancelCount(): void {
    ++this.countEpoch;
    for (const timer of this.countTimers) timer.remove(false);
    this.countTimers = [];
  }

  /** Keep the existing pin clock as authority; schedule only visual frames
   * before its next slap cue. Any newer explicit gesture cancels the arc. */
  countSwing(ms: number, first: boolean): void {
    this.cancelTravel();
    this.cancelCount();
    const epoch = this.countEpoch;
    for (const key of refereeCountKeys(ms, first)) {
      if (key.at === 0) this.referee.setFrame(key.frame);
      else
        this.countTimers.push(
          this.scene.time.delayedCall(key.at, () => {
            if (this.countEpoch === epoch) this.referee.setFrame(key.frame);
          })
        );
    }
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
    // Layout/ordinary observation must not interrupt an awaited count/hold
    // approach. Reflow already moves the current tween without cancelling it.
    if (this.countTimers.length || (this.travel && (!this.travel.watch || ms <= 0))) return;
    const spot = !g.interiorAt
      ? { x: (g.left + g.right) / 2, y: g.top + (g.bottom - g.top) * 0.06, faceLeft: false }
      : refereeWatchSpot(g, this.unit, this.watching);
    const frame = this.watching.checking && g.interiorAt ? REF.CROUCH : REF.STAND;
    const { x, y, faceLeft } = spot;
    const same =
      this.travel &&
      this.travel.frame === frame &&
      this.travel.faceLeft === faceLeft &&
      Math.hypot(this.travel.x - x, this.travel.y - y) < 2;
    if (same) return;
    const r = this.referee;
    const distance = Math.hypot(x - r.x, y - r.y);
    // Use the measured official gait pace for non-rule observation.
    // Explicit count/hold/cheat travel retains the caller's existing duration.
    const duration =
      ms <= 0 || (distance < 2 && frame === this.currentPose)
        ? 0
        : Math.max(ms, (this.distanceMetres(r.x, r.y, x, y) / REF_WALK_METRES_PER_SECOND) * 1000);
    void this.move(x, y, frame, duration, faceLeft, true);
  }

  to(x: number, y: number, frame: RefereeFrame, ms = 320, faceLeft = false): Promise<void> {
    return this.move(x, y, frame, ms, faceLeft, false);
  }

  /** Resolve the superseded visual wait once; a stale tween must not restore
   * a previous pose over a newer explicit count or match gesture.
   */
  private cancelTravel(): void {
    const previous = this.travel;
    if (!previous) return;
    this.travel = undefined;
    this.scene.tweens.killTweensOf(this.referee);
    previous.resolve();
  }

  private move(
    x: number,
    y: number,
    frame: RefereeFrame,
    ms: number,
    faceLeft: boolean,
    watch: boolean
  ): Promise<void> {
    const r = this.referee;
    this.cancelTravel();
    this.cancelCount();
    const distance = Math.hypot(x - r.x, y - r.y);
    if (ms <= 0) {
      this.currentPose = frame;
      r.setPosition(x, y)
        .setDepth(25 + Math.round(y))
        .setFrame(frame)
        .setFlipX(faceLeft);
      this.scaleAtFloor();
      return Promise.resolve();
    }
    // No sliding step-in-place if already at the official's requested spot.
    // Still retain the explicit visual wait so pin/count timing is unchanged.
    const kneeling = (pose: RefereeFrame) => pose === REF.CROUCH || pose === REF.HAND_UP || pose === REF.SLAP;
    const rising = kneeling(this.currentPose) && !kneeling(frame);
    const descending = !kneeling(this.currentPose) && kneeling(frame);
    const transitionShare = distance < 2 ? 1 : Math.min(1 / 3, 130 / ms);
    const begin = rising ? transitionShare : 0;
    const end = descending ? 1 - transitionShare : 1;
    const initial = rising
      ? REF_DESCENT[1]
      : descending && distance < 2
        ? REF_DESCENT[0]
        : distance < 2
          ? frame
          : refereeGaitFrame(0);
    r.setFrame(initial).setFlipX(distance < 2 ? faceLeft : Math.abs(x - r.x) > 1 ? x < r.x : faceLeft);
    return new Promise((resolve) => {
      let settled = false;
      const settle = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      const journey: RefTravel = { x, y, startX: r.x, startY: r.y, frame, faceLeft, watch, resolve: settle };
      this.travel = journey;
      const stop = () => {
        if (this.travel === journey) this.travel = undefined;
        settle();
      };
      this.scene.tweens.add({
        targets: r,
        x,
        y,
        duration: ms,
        ease: (progress: number) => (end > begin ? Math.min(1, Math.max(0, (progress - begin) / (end - begin))) : 1),
        onUpdate: (tween) => {
          if (this.travel !== journey) return;
          r.setDepth(25 + Math.round(r.y));
          this.scaleAtFloor();
          const progress = tween?.progress ?? 0.5;
          if (rising && progress < begin) r.setFrame(REF_DESCENT[progress < begin / 2 ? 1 : 0]);
          else if (descending && progress >= end) {
            r.setFrame(REF_DESCENT[progress < end + transitionShare / 2 ? 0 : 1]).setFlipX(faceLeft);
          } else if (distance >= 2) {
            r.setFrame(refereeGaitFrame(this.distanceMetres(journey.startX, journey.startY, r.x, r.y)));
          }
        },
        onStop: stop,
        onComplete: () => {
          if (this.travel !== journey) return;
          r.setPosition(journey.x, journey.y)
            .setDepth(25 + Math.round(journey.y))
            .setFrame(journey.frame)
            .setFlipX(journey.faceLeft);
          this.scaleAtFloor();
          this.currentPose = journey.frame;
          stop();
        },
      });
    });
  }

  shows(frame: RefereeFrame, faceLeft?: boolean, depth?: number): void {
    this.cancelTravel();
    this.cancelCount();
    this.currentPose = frame;
    this.referee.setFrame(frame);
    if (faceLeft !== undefined) this.referee.setFlipX(faceLeft);
    if (depth !== undefined) this.referee.setDepth(depth);
  }

  get x(): number {
    return this.referee.x;
  }
}
