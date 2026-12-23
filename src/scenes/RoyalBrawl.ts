import Phaser from 'phaser';
import { POSE } from '../systems/paperDoll';

export interface Brawler {
  uid: string;
  sprite?: Phaser.GameObjects.Sprite;
  shadow?: Phaser.GameObjects.Ellipse;
  visibleHeight: number;
  homeX: number;
  homeY: number;
}

/** Where pairs fight, as shares of the mat: left to right, then back to front. The middle is yours. */
const PAIR_SPOTS = [[0.26, 0], [0.74, 0], [0.1, 0.9], [0.9, 0.9]] as const;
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

/** Keeps everybody in the ring busy while two men have their turn. */
export class RoyalBrawl {
  private men: Brawler[] = [];
  private busy = new Set<string>();
  private beat = 0;
  private opened: number;
  private timer: Phaser.Time.TimerEvent;

  constructor(private scene: Phaser.Scene) {
    this.opened = scene.time.now;
    this.timer = scene.time.addEvent({ delay: BEAT_MS, loop: true, callback: () => this.step() });
  }

  /** Gives every spare man a place. They walk to it, unless they are not on screen yet. */
  arrange(men: Brawler[], box: { left: number; right: number; top: number; bottom: number }): void {
    this.men = men;
    const wide = box.right - box.left;
    men.forEach((m, i) => {
      const pair = Math.floor(i / 2);
      const alone = i === men.length - 1 && men.length % 2 === 1;
      const [ax, ay] = alone ? LONER_SPOT : PAIR_SPOTS[pair % PAIR_SPOTS.length];
      const side = alone ? 0 : i % 2 === 0 ? -1 : 1;
      m.homeX = box.left + wide * ax + side * m.visibleHeight * APART;
      m.homeY = box.top + (box.bottom - box.top) * ay;
      const s = m.sprite;
      if (!s || this.busy.has(m.uid)) return;
      s.setVisible(true).setAlpha(1).setAngle(0).setDepth(25 + Math.round(m.homeY));
      m.shadow?.setVisible(true).setDepth(20 + Math.round(m.homeY));
      // The screen is still settling at the bell, so nobody should be seen walking to his place
      if (this.scene.time.now - this.opened < SETTLE_MS) {
        s.setPosition(m.homeX, m.homeY);
        return;
      }
      this.scene.tweens.add({ targets: s, x: m.homeX, y: m.homeY, duration: 350, ease: 'Sine.easeInOut' });
    });
  }

  /** Leaves a man alone while something else moves him. */
  release(...men: Brawler[]): void {
    for (const m of men) this.busy.add(m.uid);
  }

  takeBack(...men: Brawler[]): void {
    for (const m of men) this.busy.delete(m.uid);
  }

  stop(): void {
    this.timer.remove();
  }

  private step(): void {
    this.beat += 1;
    for (let i = 0; i < this.men.length; i += 2) {
      const [a, b] = [this.men[i], this.men[i + 1]];
      if (this.busy.has(a.uid) || !a.sprite?.active) continue;
      if (!b?.sprite || this.busy.has(b.uid)) {
        a.sprite.setFrame(this.beat % 4 < 2 ? POSE.IDLE : POSE.OVERHEAD);
        continue;
      }
      a.sprite.setFlipX(false);
      b.sprite.setFlipX(true);
      const pair = i / 2;
      const phase = this.beat + pair * 2;
      if (pair % 2 === 1 && phase % 12 < 7) {
        // The pair on the right is by the ropes: the left man of the two does the lifting
        a.sprite.setFrame(AT_THE_ROPES[0]);
        b.sprite.setFrame(AT_THE_ROPES[1]);
        continue;
      }
      const [pa, pb] = TRADING[phase % TRADING.length];
      a.sprite.setFrame(pa);
      b.sprite.setFrame(pb);
    }
  }
}
