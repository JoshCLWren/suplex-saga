import Phaser from 'phaser';
import { newTargets } from '../systems/battleRoyal';
import { wrestlerSheetComplete, wrestlerTextureReady } from '../systems/characterRenderer';
import { WALK_STEP_MS, walkDuration } from '../systems/groundedLocomotion';
import { POSE, runFrame, walkFrame } from '../systems/paperDoll';

export interface Brawler {
  uid: string;
  sprite?: Phaser.GameObjects.Sprite;
  shadow?: Phaser.GameObjects.Image;
  visibleHeight: number;
  homeX: number;
  homeY: number;
}

/** Where pairs fight, as shares of the mat: left to right, then back to front. The middle is yours. */
const PAIR_SPOTS = [
  [0.26, 0],
  [0.74, 0],
  [0.1, 0.9],
  [0.9, 0.9],
] as const;
const LONER_SPOT = [0.5, 0] as const;
const APART = 0.2;
const BEAT_MS = 520;
const SETTLE_MS = 1500;
/** What two men do to each other, one line per beat. The left man first. */
const TRADING: ReadonlyArray<readonly [number, number]> = [
  [POSE.STRIKE, POSE.HURT],
  [POSE.IDLE, POSE.IDLE],
  [POSE.HURT, POSE.CLOTHESLINE],
  [POSE.WAIST_LOCK, POSE.HURT],
  [POSE.HEADLOCK, POSE.WAIST_LOCK],
];
/** By the ropes, the inside man tries to lift the outside one over. */
const AT_THE_ROPES = [POSE.HEAVE, POSE.CLING] as const;

/** Walking pace, in body heights a second, and how long each step shows. */
const RUN_STEP_MS = 90;

/**
 * Takes a man across the mat on his feet. Without this he glides there with his legs still.
 * Returns the walk, so it can be stopped, or nothing when he is already there.
 */
export type WalkProjection = (share: number) => { x: number; y: number };

export function walkTo(
  scene: Phaser.Scene,
  man: { sprite?: Phaser.GameObjects.Sprite; shadow?: Phaser.GameObjects.Image; visibleHeight: number },
  x: number,
  y: number,
  opts: { maxMs?: number; arrived?: () => void; run?: boolean; project?: WalkProjection } = {}
): Phaser.Tweens.Tween | undefined {
  const s = man.sprite;
  if (!s) return undefined;
  const [fromX, fromY] = [s.x, s.y];
  const far = Math.hypot(x - fromX, y - fromY);
  if (far < man.visibleHeight * 0.08) {
    const at = opts.project?.(1) ?? { x, y };
    s.setPosition(at.x, at.y);
    opts.arrived?.();
    return undefined;
  }
  const ms = walkDuration(far, man.visibleHeight, opts.maxMs);
  if (Math.abs(x - fromX) > 1) s.setFlipX(x < fromX);
  const frame = opts.run ? runFrame : walkFrame;
  s.setAngle(0).setFrame(frame(0));
  const shadowDrop = man.shadow ? man.shadow.y - fromY : 0;
  return scene.tweens.add({
    // With a changing projection tween the clock, not stale sprite pixel coordinates.
    ...(opts.project ? { targets: { share: 0 }, share: 1 } : { targets: s, x, y }),
    duration: ms,
    onUpdate: (tween: Phaser.Tweens.Tween) => {
      const at = opts.project?.(tween.progress);
      if (at) s.setPosition(at.x, at.y);
      s.setFrame(frame((tween.progress * ms) / (opts.run ? RUN_STEP_MS : WALK_STEP_MS)));
      man.shadow?.setPosition(s.x, s.y + shadowDrop);
    },
    onComplete: () => {
      const at = opts.project?.(1);
      if (at) s.setPosition(at.x, at.y);
      s.setFrame(POSE.IDLE);
      opts.arrived?.();
    },
  });
}

/** Keeps everybody in the ring busy while two men have their turn. */
export class RoyalBrawl {
  private men: Brawler[] = [];
  private busy = new Set<string>();
  /** Who each man is fighting. */
  private partners = new Map<string, string>();
  /** Where each man stands, as shares of the mat, so turning the phone does not move him about it. */
  private spots = new Map<string, { u: number; v: number }>();
  private box = { left: 0, right: 1, top: 0, bottom: 1 };
  private walks = new Map<string, Phaser.Tweens.Tween>();
  private beat = 0;
  private opened: number;
  private timer: Phaser.Time.TimerEvent;

  constructor(private scene: Phaser.Scene) {
    this.opened = scene.time.now;
    this.timer = scene.time.addEvent({ delay: BEAT_MS, loop: true, callback: () => this.step() });
  }

  /**
   * Keeps the spare men where they stand. They only get places at the bell; after that a man moves when he
   * walks over to somebody new.
   */
  arrange(men: Brawler[], box: { left: number; right: number; top: number; bottom: number }): void {
    this.men = men;
    // the same ring as last time, so a man who is off his spot has to walk to it
    const same = (['left', 'right', 'top', 'bottom'] as const).every((side) => box[side] === this.box[side]);
    this.box = box;
    const [wide, deep] = [box.right - box.left, box.bottom - box.top || 1];
    // The screen is still settling at the bell, so nobody should be seen walking to his place
    const settling = this.scene.time.now - this.opened < SETTLE_MS;
    // a man who went into your fight is somewhere else by the time he comes back
    const here = new Set(men.map((m) => m.uid));
    for (const uid of this.spots.keys()) if (!here.has(uid)) this.spots.delete(uid);
    men.forEach((m, i) => {
      const s = m.sprite;
      if (settling) {
        const pair = Math.floor(i / 2);
        const alone = i === men.length - 1 && men.length % 2 === 1;
        const [ax, ay] = alone ? LONER_SPOT : PAIR_SPOTS[pair % PAIR_SPOTS.length];
        const side = alone ? 0 : i % 2 === 0 ? -1 : 1;
        this.spots.set(m.uid, { u: ax + (side * m.visibleHeight * APART) / wide, v: ay });
        const mate = alone ? undefined : men[i ^ 1];
        if (mate) this.partners.set(m.uid, mate.uid);
      } else if (!this.spots.has(m.uid) && s) {
        // back from your fight: he carries on from where he is
        this.spots.set(m.uid, { u: (s.x - box.left) / wide, v: (s.y - box.top) / deep });
      }
      const spot = this.spots.get(m.uid) ?? { u: 0.5, v: 0 };
      m.homeX = box.left + wide * Phaser.Math.Clamp(spot.u, 0.04, 0.96);
      m.homeY = box.top + deep * Phaser.Math.Clamp(spot.v, 0, 1);
      if (!s || this.busy.has(m.uid) || this.walks.has(m.uid)) return;
      const ready = wrestlerTextureReady(s.texture?.key ?? '');
      const onFoot = ready && !settling && same && s.visible;
      s.setVisible(ready)
        .setAlpha(1)
        .setAngle(0)
        .setDepth(25 + Math.round(m.homeY));
      m.shadow?.setVisible(ready).setDepth(20 + Math.round(m.homeY));
      if (onFoot) this.send(m, m.homeX, m.homeY);
      else s.setPosition(m.homeX, m.homeY);
    });
    if (!settling) this.seekTargets();
  }

  /** A man with nobody left to fight walks up to another one like him. */
  private seekTargets(): void {
    const standing = this.men.filter(
      (m) => m.sprite && !this.busy.has(m.uid) && wrestlerTextureReady(m.sprite.texture?.key ?? '')
    );
    const moves = newTargets(
      this.partners,
      standing.map((m) => ({ uid: m.uid, x: m.sprite!.x, y: m.sprite!.y }))
    );
    for (const { walker, target } of moves) {
      const [w, t] = [walker, target].map((uid) => standing.find((m) => m.uid === uid)!);
      this.partners.set(walker, target);
      this.partners.set(target, walker);
      // up to the side he is coming from, unless that would be through the ropes
      const gap = w.visibleHeight * APART * 2;
      let x = t.sprite!.x + (w.sprite!.x < t.sprite!.x ? -gap : gap);
      if (x < this.box.left || x > this.box.right) x = 2 * t.sprite!.x - x;
      this.send(w, x, t.sprite!.y);
    }
  }

  private send(m: Brawler, x: number, y: number): void {
    this.remember(m, x, y);
    m.homeX = x;
    m.homeY = y;
    m.sprite!.setDepth(25 + Math.round(y));
    m.shadow?.setDepth(20 + Math.round(y));
    const walk = walkTo(this.scene, m, x, y, { arrived: () => this.walks.delete(m.uid) });
    if (walk) this.walks.set(m.uid, walk);
  }

  private remember(m: Brawler, x: number, y: number): void {
    const { left, right, top, bottom } = this.box;
    this.spots.set(m.uid, { u: (x - left) / (right - left), v: (y - top) / (bottom - top || 1) });
  }

  private halt(uid: string): void {
    this.walks.get(uid)?.remove();
    this.walks.delete(uid);
  }

  /** Leaves a man alone while something else moves him. */
  release(...men: Brawler[]): void {
    for (const m of men) {
      this.busy.add(m.uid);
      this.halt(m.uid);
    }
  }

  takeBack(...men: Brawler[]): void {
    for (const m of men) {
      this.busy.delete(m.uid);
      // he stays wherever that left him
      if (m.sprite?.visible) this.remember(m, m.sprite.x, m.sprite.y);
    }
  }

  stop(): void {
    this.timer.remove();
  }

  private step(): void {
    this.beat += 1;
    const byUid = new Map(this.men.map((m) => [m.uid, m]));
    // a man on his way somewhere is left to walk
    const free = (m?: Brawler) =>
      m?.sprite?.active && m.sprite.visible && !this.busy.has(m.uid) && !this.walks.has(m.uid) ? m : undefined;
    const seen = new Set<string>();
    this.men.forEach((man, i) => {
      if (seen.has(man.uid) || !free(man)) return;
      const complete = (m: Brawler) => wrestlerSheetComplete(m.sprite?.texture?.key ?? '');
      const mate = byUid.get(this.partners.get(man.uid) ?? '');
      if (!mate) {
        if (!complete(man)) {
          man.sprite!.setFrame(POSE.IDLE);
          return;
        }
        man.sprite!.setFrame(this.beat % 4 < 2 ? POSE.IDLE : POSE.OVERHEAD);
        return;
      }
      if (!free(mate)) return;
      seen.add(man.uid).add(mate.uid);
      if (!complete(man) || !complete(mate)) {
        man.sprite!.setFrame(POSE.IDLE);
        mate.sprite!.setFrame(POSE.IDLE);
        return;
      }
      const [a, b] = man.sprite!.x <= mate.sprite!.x ? [man, mate] : [mate, man];
      a.sprite!.setFlipX(false);
      b.sprite!.setFlipX(true);
      const phase = this.beat + i;
      const share = (b.sprite!.x - this.box.left) / (this.box.right - this.box.left);
      const insideShare = (a.sprite!.x - this.box.left) / (this.box.right - this.box.left);
      if ((share > 0.82 || insideShare < 0.18) && phase % 12 < 7) {
        // by either side's ropes the inside man does the lifting
        const [lifter, lifted] = share > 0.82 ? [a, b] : [b, a];
        lifter.sprite!.setFrame(AT_THE_ROPES[0]);
        lifted.sprite!.setFrame(AT_THE_ROPES[1]);
        return;
      }
      const [pa, pb] = TRADING[phase % TRADING.length];
      a.sprite!.setFrame(pa);
      b.sprite!.setFrame(pb);
    });
  }
}
