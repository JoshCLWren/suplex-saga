// The extra sprites a pose needs: an arm laid across the other man, or a part drawn behind both.
import type Phaser from 'phaser';
import type { Loop } from '../../data/moves/format';
import { POSE } from '../../systems/paperDoll';
import { cutFrames } from '../../systems/characterRenderer';
import type { CombatUnit } from '../BattleScene';

/** Holds painted in two layers: the whole man, the man without his near arm, and that arm. */
const WRAPS = [[POSE.GERMAN, POSE.GERMAN_BODY, POSE.GERMAN_ARM]] as const;

export class BodyLayers {
  private arms = new Map<string, Phaser.GameObjects.Sprite>();
  private parts = new Map<string, Phaser.GameObjects.Sprite>();
  /** The whole frame of each man now showing what was left after a part was cut off. */
  private tucked = new Map<string, number>();

  constructor(private scene: Phaser.Scene) {}

  /** Holding a man from behind: the near arm is its own sprite, so it can lie across him. */
  wrap(u: CombatUnit, frame: number, depth: number): void {
    const hold = WRAPS.find(([whole]) => frame >= whole && frame < whole + 4);
    if (!hold) return this.unwrap(u);
    const [whole, body, armFrame] = hold;
    const pose = frame - whole;
    const s = u.sprite!;
    s.setFrame(body + pose);
    let arm = this.arms.get(u.uid);
    if (!arm) {
      arm = this.scene.add.sprite(0, 0, s.texture.key);
      this.arms.set(u.uid, arm);
    }
    arm
      .setTexture(s.texture.key, armFrame + pose)
      .setOrigin(s.originX, s.originY)
      .setScale(s.scaleX, s.scaleY)
      .setFlipX(s.flipX)
      .setAngle(s.angle)
      .setPosition(s.x, s.y)
      .setDepth(depth)
      .setVisible(true);
  }

  /** Puts the arm back: a man left on the armless frame would really be one short. */
  unwrap(u: CombatUnit): void {
    this.arms.get(u.uid)?.setVisible(false);
    const s = u.sprite;
    const shown = Number(s?.frame.name);
    const hold = WRAPS.find(([, body]) => shown >= body && shown < body + 4);
    if (s && hold) s.setFrame(hold[0] + shown - hold[1]);
  }

  /** Draws the marked part of his pose as its own sprite, behind both men. */
  tuck(u: CombatUnit, body: { p: string; cut?: Loop[] }, depth: number): void {
    const cut = cutFrames(body);
    if (!cut) return;
    const s = u.sprite!;
    this.tucked.set(u.uid, Number(s.frame.name));
    s.setFrame(cut[1]);
    let part = this.parts.get(u.uid);
    if (!part) {
      part = this.scene.add.sprite(0, 0, s.texture.key);
      this.parts.set(u.uid, part);
    }
    part
      .setTexture(s.texture.key, cut[0])
      .setOrigin(s.originX, s.originY)
      .setScale(s.scaleX, s.scaleY)
      .setFlipX(s.flipX)
      .setAngle(s.angle)
      .setPosition(s.x, s.y)
      .setDepth(depth)
      .setVisible(true);
  }

  /** Puts him back together: a man left on the cut frame would really be missing the part. */
  untuck(u: CombatUnit): void {
    this.parts.get(u.uid)?.setVisible(false);
    const whole = this.tucked.get(u.uid);
    if (whole === undefined) return;
    this.tucked.delete(u.uid);
    u.sprite?.setFrame(whole);
  }
}
