import type { Loop } from '../data/moves/format';
import type Phaser from 'phaser';
import { POSE_NAMES, sampleMove, type BodyPose, type MoveKey, type MoveSpec, type RingAnchors } from '../data/moves';
import { PAINTED_FOR_ALL, PAINTED_KEYS } from '../data/moves/painted';
import { PAINTED_WINS } from '../data/moves/pairs/winners';
import { heldAt } from '../data/moves/held';
import { impactOf } from '../systems/impact';
import { composePair, loadPairArt, pairArtReady, PAIR_FRAME, PAIR_FRAMES, PAIR_MOVES, pairKeys, pairMirrored, pairTime, pairPicture, pairScale, type PairSheet } from '../systems/pairArt';
import { frameOfPose, POSE, walkFrame } from '../systems/paperDoll';
import { cutFrames, LINEAR_FILTER, SHEET_SCALE, WRESTLER_SPRITE_UNIT } from '../systems/characterRenderer';
import { carryAngle, heldWeapon, WEAPON_CELL, WEAPON_GRIP, weaponLook, weaponScale } from '../systems/weaponArt';
import type { CombatUnit } from './BattleScene';

/** How fast moves play against the times they are keyed at. */
const MOVE_TEMPO = 1.1;
/** How long a man sinks into the ropes before they throw him back, and how far, in body heights. */
/** How long each step of the walk into a move shows. */
const APPROACH_STEP_MS = 130;
export const ROPE_GIVE_MS = 260;
export const ROPE_GIVE = 0.2;

/** Painted referee, one 384px cell per pose. */
export const REF = { STAND: 0, WALK: 1, CROUCH: 2, HAND_UP: 3, SLAP: 4, POINT: 5, WAVE: 6, RAISE: 7 } as const;
const REF_FEET = 362 / 384;
const REF_STANDING_PX = 299;
const FEET_ORIGIN = 220 / 224;
/** Named poses are the sheet's first frames, in order; painted ones come after the unnamed rest. */
const FRAME_OF = Object.fromEntries(POSE_NAMES.map((p) => [p, frameOfPose(p)])) as Record<BodyPose['p'], number>;
/** Holds painted in two layers: the whole man, the man without his near arm, and that arm. */
const WRAPS = [
  [POSE.GERMAN, POSE.GERMAN_BODY, POSE.GERMAN_ARM],
] as const;
const NAME_OF = new Map(Object.entries(FRAME_OF).map(([p, frame]) => [frame, p as BodyPose['p']]));
/** In trunks: clothed staff have none of the painted moves. */
const bare = (u: CombatUnit) => !u.appearance.outfit;
const plain = (u: CombatUnit) => u.appearance.build === 'average' && bare(u);

export interface RingGeometry {
  left: number;
  right: number;
  top: number;
  bottom: number;
  postLeft: number;
  postRight: number;
  postY: number;
  /** The left side rope at a standing height, where there is one. The mat edge stands in for it if not. */
  ropeAt?: (y: number) => number;
}
/** A man's middle stays this far in from the rope his back is against, in body heights. */
const BACK_TO_ROPE = 0.1;

export type Outcome = 'land' | 'dodge' | 'block';

export interface PlayOptions {
  attacker: CombatUnit;
  target: CombatUnit;
  move: MoveSpec;
  outcome: Outcome;
  weapon?: string;
  onImpact: (kind: 'hit' | 'slam', first: boolean, x: number, y: number) => void;
  onWhiff?: () => void;
  /** A man has run into the side ropes at this x. */
  onRope?: (x: number) => void;
  /** A hold that stays on afterwards. */
  keep?: boolean;
  /** How hard it lands, when not the move's own power (specials, weapons). */
  power?: number;
}

interface Playing extends PlayOptions {
  dir: 1 | -1;
  unit: number;
  ring: RingAnchors;
  /** Opponent's starting spot: where it is, and where it slides to so the whole move fits in the ring. */
  fromX: number;
  toX: number;
  floorFrom: number;
  floorTo: number;
  walk: number;
  walkMs: number;
  a0: { x: number; y: number; r: number };
  d0: { x: number; y: number; r: number };
  ms: number;
  freeze: number;
  /** The man in the ropes, and how long he has been there. */
  rope?: { u: CombatUnit; out: 1 | -1; x: number; ms: number };
  contact: number;
  end: number;
  lastKey: number;
  impacts: number;
  whiffed: boolean;
  resolve: () => void;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const smooth = (t: number) => t * t * (3 - 2 * t);

interface Frozen {
  sprite: Phaser.GameObjects.Sprite;
  x: number;
  y: number;
  rotation: number;
  frame: string | number;
  flip: boolean;
  depth: number;
}

/** Which picture of a painted hold is the one it rests on. */
const HELD_PICTURE = 5;
/** A quarter of how long a strain lasts. */
const STRAIN_MS = 260;

/**
 * Everything that performs in the ring: plays move data on two wrestlers, puts weapons in hands, runs the
 * referee, and moves the camera. The whole ring is in view until something happens.
 */
export class MoveStage {
  ring: RingGeometry = { left: 0, right: 1, top: 0, bottom: 1, postLeft: 0, postRight: 1, postY: 0 };
  /** The part of the screen between the health bars and the menu. */
  view = { top: 0, bottom: 1, width: 1 };
  private now: Playing | null = null;
  private cam = { z: 1, x: 0, y: 0 };
  private camGoal: { x: number; y: number; z: number } | null = null;
  private referee: Phaser.GameObjects.Sprite;
  private refUnit = 80;
  private weapons = new Map<string, Phaser.GameObjects.Sprite>();
  private arms = new Map<string, Phaser.GameObjects.Sprite>();
  private parts = new Map<string, Phaser.GameObjects.Sprite>();
  /** The whole frame of each man now showing what was left after a part was cut off. */
  private tucked = new Map<string, number>();
  private pair: PairSheet | null = null;
  private pairSprite?: Phaser.GameObjects.Sprite;
  private painted?: { look: string; sheet: PairSheet };
  /** A hold that is still on: the two stay tangled, between turns, until it is let go. */
  private held: { attacker: CombatUnit; target: CombatUnit; move: string; dir: 1 | -1; size: number; x: number; floor: number; depth: number; ms: number; men: Frozen[] | null } | null = null;

  constructor(private scene: Phaser.Scene) {
    this.referee = scene.add.sprite(0, 0, 'referee', REF.STAND).setOrigin(0.5, REF_FEET).setDepth(22);
  }

  get zoom(): number {
    return this.cam.z;
  }

  get playing(): boolean {
    return this.now !== null;
  }

  // --- Moves ---

  /** Ends a locked hold: the two are themselves again. */
  unlock(): void {
    const held = this.held;
    if (!held) return;
    this.held = null;
    this.unwrap(held.attacker);
    this.untuck(held.attacker);
    this.untuck(held.target);
    this.pairSprite?.setVisible(false);
    held.attacker.sprite?.setVisible(true);
    held.target.sprite?.setVisible(true);
  }

  /** Makes him strain against the hold, for a turn spent in it. */
  strain(): void {
    if (this.held) this.held.ms = STRAIN_MS * 4;
  }

  play(o: PlayOptions, retried = false): Promise<void> {
    this.unlock();
    const dir = o.attacker.team === 'player' ? 1 : -1;
    const unit = (o.attacker.visibleHeight + o.target.visibleHeight) / 2;
    const atk = o.attacker.sprite;
    const tgt = o.target.sprite;
    const fits = PAINTED_FOR_ALL.has(o.move.id) ? bare : plain;
    // civilians have no painted pair; wrestlers' moves come only from the paintings, fetched when first used
    const lands = o.outcome === 'land';
    let paired = PAINTED_WINS.has(o.move.id) && o.move.id in PAIR_MOVES && !o.attacker.appearance.outfit && !o.target.appearance.outfit;
    const builds = [o.attacker.appearance.build, o.target.appearance.build] as const;
    if (paired && !pairArtReady(o.move.id, ...builds)) {
      if (!retried) {
        return loadPairArt(o.move.id, ...builds)
          .catch((error) => console.error(error))
          .then(() => this.play(o, true));
      }
      paired = false;
    }
    this.pair = null;
    if (paired) {
      // a phone can refuse a canvas this big: then the suplex plays the ordinary way instead of stopping the match
      try {
        this.pair = this.paintPair(o.move.id, o.attacker, o.target);
      } catch (error) {
        console.error(error);
        paired = false;
      }
    }
    const painted = paired ? pairKeys(o.move.id, o.move.keys, lands) : fits(o.attacker) && fits(o.target) ? PAINTED_KEYS[o.move.id] : undefined;
    if (painted) o = { ...o, move: { ...o.move, keys: painted } };
    const keys = o.move.keys;
    if (!atk || !tgt || keys.length === 0) return Promise.resolve();
    const g = this.ring;
    const nearPost = dir > 0 ? g.postLeft : g.postRight;
    const farPost = dir > 0 ? g.postRight : g.postLeft;
    const upTop = o.move.group === 'toprope';
    const floorFrom = o.target.homeY;
    // A man on the top rope is fought in his corner, so the attacker goes back there to meet him
    const floorTo = upTop ? g.postY + 0.62 * unit : floorFrom;
    const fromX = upTop ? farPost : this.middle(o.target).x;
    // Nobody drags a man across the mat to stomp him: moves on a downed man happen where he lies
    const toX = upTop || o.move.group === 'ground' ? fromX : this.fitInRing(keys, fromX, dir, unit);
    // A man running the ropes goes all the way to them, which is well outside where men stand to fight
    const leftRope = g.ropeAt ? g.ropeAt(floorTo) + BACK_TO_ROPE * unit : g.left;
    const rightRope = g.ropeAt ? g.left + g.right - leftRope : g.right;
    const ring: RingAnchors = {
      nearRope: (((dir > 0 ? leftRope : rightRope) - toX) * dir) / unit,
      farRope: ((upTop ? farPost : dir > 0 ? rightRope : leftRope) - toX) * dir / unit,
      post: ((nearPost - toX) * dir) / unit,
      postY: (floorTo - g.postY) / unit,
    };
    const contact = keys.find((k) => k.fx === 'hit' || k.fx === 'slam')?.t ?? keys[keys.length - 1].t;
    const start = sampleMove(keys, 0, ring).a;
    const a0 = this.middle(o.attacker);
    const far = Math.hypot(a0.x - (fromX + dir * start.x * unit), a0.y - (floorTo - (start.y + 0.5) * unit));
    return new Promise((resolve) => {
      this.now = {
        ...o, dir, unit, ring, fromX, toX, floorFrom, floorTo, contact, resolve,
        walk: 0,
        keep: o.keep && o.outcome === 'land',
        // a walking pace: hurried across any distance, he glides with his legs barely moving
        walkMs: far < unit * 0.12 ? 1 : clamp((far / unit) * 420, 90, 1100),
        a0,
        d0: this.middle(o.target),
        ms: 0,
        freeze: 0,
        // a hold that stays on stops while he still has it gripped, before the animation lets go
        end: o.keep && o.outcome === 'land' ? (this.pair ? pairTime(o.move.id, HELD_PICTURE) + 120 : heldAt(keys, contact)) : o.outcome === 'block' ? contact + 300 : keys[keys.length - 1].t,
        lastKey: 0,
        impacts: 0,
        whiffed: false,
      };
      atk.setVisible(true);
      tgt.setVisible(true);
    });
  }

  private paintPair(move: string, a: CombatUnit, d: CombatUnit): PairSheet {
    // painting takes long enough to be felt, so the same two men are painted once
    const look = JSON.stringify([move, a.appearance, d.appearance]);
    if (this.painted?.look === look && this.scene.textures.exists('pair_move')) {
      this.pairSprite!.setTexture('pair_move', 0);
      return this.painted.sheet;
    }
    const sheet = composePair(move, a.appearance, d.appearance, SHEET_SCALE);
    const textures = this.scene.textures;
    this.pairSprite?.setVisible(false);
    if (textures.exists('pair_move')) textures.remove('pair_move');
    const texture = textures.addCanvas('pair_move', sheet.canvas)!;
    const size = PAIR_FRAME * SHEET_SCALE;
    for (let k = 0; k < PAIR_FRAMES; k++) texture.add(k, 0, (k % 4) * size, Math.floor(k / 4) * size, size, size);
    this.pairSprite?.setTexture('pair_move', 0);
    this.pairSprite ??= this.scene.add.sprite(0, 0, 'pair_move', 0).setVisible(false);
    texture.setFilter(LINEAR_FILTER);
    this.painted = { look, sheet };
    return sheet;
  }

  /** While a painted picture is up it stands in for both men. */
  private showPair(m: Playing, x: number, floor: number, depth: number): void {
    // a blocked or dodged move gets no further than the grab
    const k = this.pair ? Math.min(pairPicture(m.move.id, m.ms), m.outcome === 'land' ? 7 : 1) : -1;
    const shown = k >= 0 && m.ms < m.end;
    this.pairSprite?.setVisible(shown);
    m.attacker.sprite!.setVisible(!shown);
    m.target.sprite!.setVisible(!shown);
    if (!shown) return;
    this.placePair(m.move.id, k, m.dir, m.unit, x, floor, depth);
  }

  private placePair(move: string, k: number, dir: 1 | -1, size: number, x: number, floor: number, depth: number): void {
    const flip = dir < 0 !== pairMirrored(move, k);
    const at = this.pair!.anchors[k];
    const unit = (size / this.pair!.standing) * pairScale(move, k);
    this.pairSprite!
      .setFrame(k)
      .setOrigin((flip ? PAIR_FRAME - at.x : at.x) / PAIR_FRAME, at.y / PAIR_FRAME)
      .setFlipX(flip)
      .setScale(unit / SHEET_SCALE)
      .setPosition(x, floor)
      .setDepth(depth);
  }

  private middle(u: CombatUnit): { x: number; y: number; r: number } {
    const s = u.sprite!;
    const half = u.visibleHeight / 2;
    return { x: s.x + Math.sin(s.rotation) * half, y: s.y - Math.cos(s.rotation) * half, r: s.angle };
  }

  /** Slides the action over when a throw would carry somebody through the ropes. */
  private fitInRing(keys: MoveKey[], x: number, dir: number, unit: number): number {
    let lo = 0;
    let hi = 0;
    for (const k of keys.slice(1)) {
      for (const b of [k.a, k.d]) {
        if (b.at) continue;
        lo = Math.min(lo, b.x);
        hi = Math.max(hi, b.x);
      }
    }
    const a = x + dir * lo * unit;
    const b = x + dir * hi * unit;
    const pad = 0.42 * unit;
    const left = Math.min(a, b) - pad;
    const right = Math.max(a, b) + pad;
    if (left < this.ring.left) return x + this.ring.left - left;
    if (right > this.ring.right) return x + this.ring.right - right;
    return x;
  }

  private put(u: CombatUnit, x: number, y: number, r: number, frame: number, flip: boolean, depth: number): void {
    const half = u.visibleHeight / 2;
    const rad = (r * Math.PI) / 180;
    u.sprite!
      .setOrigin(0.5, FEET_ORIGIN)
      .setScale(u.unitScale * WRESTLER_SPRITE_UNIT)
      .setFrame(frame)
      .setFlipX(flip)
      .setAngle(r)
      .setPosition(x - Math.sin(rad) * half, y + Math.cos(rad) * half)
      .setDepth(depth);
  }

  private pose(m: Playing, u: CombatUnit, b: BodyPose, side: 1 | -1, ox: number, floor: number, depth: number): void {
    const half = u.visibleHeight / 2;
    this.put(u, ox + m.dir * b.x * m.unit, floor - b.y * m.unit - half, b.r * m.dir, FRAME_OF[b.p], b.f * side * m.dir < 0, depth);
    u.groundY = floor;
  }

  /** Holding a man from behind: the near arm is its own sprite, so it can lie across him. */
  private wrap(u: CombatUnit, frame: number, depth: number): void {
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
  private unwrap(u: CombatUnit): void {
    this.arms.get(u.uid)?.setVisible(false);
    const s = u.sprite;
    const shown = Number(s?.frame.name);
    const hold = WRAPS.find(([, body]) => shown >= body && shown < body + 4);
    if (s && hold) s.setFrame(hold[0] + shown - hold[1]);
  }

  /** Draws the marked part of his pose as its own sprite, behind both men. */
  private tuck(u: CombatUnit, body: { p: string; cut?: Loop[] }, depth: number): void {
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
  private untuck(u: CombatUnit): void {
    this.parts.get(u.uid)?.setVisible(false);
    const whole = this.tucked.get(u.uid);
    if (whole === undefined) return;
    this.tucked.delete(u.uid);
    u.sprite?.setFrame(whole);
  }

  private step(m: Playing, dtMs: number): void {
    const { attacker, target, dir, unit } = m;
    const depth = 1200;
    if (m.walk < m.walkMs) {
      m.walk = Math.min(m.walkMs, m.walk + dtMs);
      const t = m.walk / m.walkMs;
      const f = sampleMove(m.move.keys, 0, m.ring);
      const floor = m.floorFrom + (m.floorTo - m.floorFrom) * t;
      const go = (u: CombatUnit, from: Playing['a0'], b: BodyPose, side: 1 | -1, walking: boolean) => {
        const x = m.fromX + dir * b.x * unit;
        const y = m.floorTo - b.y * unit - u.visibleHeight / 2;
        const nx = from.x + (x - from.x) * t;
        const ny = from.y + (y - from.y) * t;
        const frame = walking ? walkFrame(m.walk / APPROACH_STEP_MS) : FRAME_OF[b.p];
        const flip = walking && Math.abs(x - from.x) > unit * 0.2 ? x < from.x : b.f * side * dir < 0;
        this.put(u, nx, ny, from.r + (b.r * dir - from.r) * t, frame, flip, side > 0 ? depth + 2 : depth);
        u.groundY = u === target ? floor : from.y + u.visibleHeight / 2 + (m.floorTo - from.y - u.visibleHeight / 2) * t;
      };
      go(target, m.d0, f.d, -1, false);
      go(attacker, m.a0, f.a, 1, m.walkMs > 80 && f.a.y < 0.2);
      this.follow();
      return;
    }
    if (this.pairSprite?.visible && (m.freeze > 0 || m.rope)) {
      attacker.sprite!.setVisible(false);
      target.sprite!.setVisible(false);
    }
    if (m.freeze > 0) {
      m.freeze -= dtMs;
      const s = target.sprite!;
      s.x += (Math.floor(m.freeze / 22) % 2 ? 1 : -1) * unit * 0.02;
      return;
    }
    if (m.rope) {
      // Time stands still for the move while the ropes stretch and send him back
      m.rope.ms += dtMs;
      const t = Math.min(1, m.rope.ms / ROPE_GIVE_MS);
      m.rope.u.sprite!.x = m.rope.x + m.rope.out * Math.sin(t * Math.PI) * ROPE_GIVE * unit;
      if (t >= 1) m.rope = undefined;
      this.follow();
      return;
    }
    m.ms = Math.min(m.end, m.ms + dtMs * MOVE_TEMPO);
    const ox = m.fromX + (m.toX - m.fromX) * smooth(clamp(m.ms / Math.max(1, m.contact), 0, 1));
    // the ropes and posts stay put while the rest of the move slides to where it fits
    const slid = ((m.toX - ox) * dir) / unit;
    const ring = { ...m.ring, nearRope: m.ring.nearRope + slid, farRope: m.ring.farRope + slid, post: m.ring.post + slid };
    const f = sampleMove(m.move.keys, m.outcome === 'block' ? Math.min(m.ms, m.contact - 1) : m.ms, ring);
    const floor = m.floorTo;
    let a = f.a;
    let d = f.d;
    let dFloor = floor;
    if (m.outcome === 'dodge') {
      const flat = m.move.rules.foe[0] === 'down';
      const t = smooth(clamp((m.ms - m.contact + 240) / 220, 0, 1));
      const s = sampleMove(m.move.keys, 0, m.ring).d;
      d = { ...s, p: flat ? 'onback' : t > 0 && t < 1 ? 'step1' : 'stand', x: s.x + t * (flat ? 0.8 : 0.3), r: 0 };
      if (!flat) dFloor = floor - t * unit * 0.24;
      const crash = m.move.group === 'diving' || m.move.group === 'running';
      if (crash && m.ms > m.contact) {
        const fall = clamp((m.ms - m.contact) / 220, 0, 1);
        a = { ...a, p: 'onbelly', y: Math.max(0, a.y * (1 - fall)), r: a.r * (1 - fall), f: 1 };
      }
    } else if (m.outcome === 'block' && m.ms >= m.contact) {
      const t = smooth(clamp((m.ms - m.contact) / 280, 0, 1));
      a = { ...a, p: 'hurt', x: a.x - 0.5 * t, y: a.y * (1 - t), r: -10 * Math.sin(t * Math.PI) };
      d = { ...sampleMove(m.move.keys, 0, m.ring).d, r: 0 };
      if (d.p === 'stand') d.p = t < 0.8 ? 'punch' : 'stand';
    }
    const aFront = f.front === 'a';
    this.untuck(target);
    this.untuck(attacker);
    this.pose(m, target, d, -1, ox, dFloor, aFront ? depth : depth + 4);
    this.pose(m, attacker, a, 1, ox, floor, depth + 2);
    this.wrap(attacker, FRAME_OF[a.p], depth + 5);
    if (d.tuck) this.tuck(target, d, depth - 1);
    if (a.tuck) this.tuck(attacker, a, depth - 1);
    this.showPair(m, ox - dir * 0.4 * unit, floor, depth + 3);
    if (m.weapon) this.hold(attacker, m.weapon, a, f.w, ox, floor, m.dir, unit, depth + 3);

    while (m.lastKey < f.index || (m.outcome === 'block' && !m.whiffed && m.ms >= m.contact)) {
      if (m.outcome === 'block' && m.ms >= m.contact) {
        m.whiffed = true;
        m.onWhiff?.();
        break;
      }
      const key = m.move.keys[++m.lastKey];
      if (key.fx === 'rope') {
        const u = key.d.at ? target : attacker;
        const x = u.sprite!.x;
        const out = x < (this.ring.left + this.ring.right) / 2 ? -1 : 1;
        m.rope = { u, out, x, ms: 0 };
        m.onRope?.(x);
      }
      if (key.fx === 'hit' || key.fx === 'slam') {
        if (m.outcome === 'dodge') {
          if (!m.whiffed) m.onWhiff?.();
          m.whiffed = true;
          continue;
        }
        const ax = ox + dir * a.x * unit;
        const dx = ox + dir * d.x * unit;
        const x = key.fx === 'hit' ? dx + (ax - dx) * 0.3 : dx;
        const y = key.fx === 'hit' ? floor - (d.y + (m.move.rules.foe[0] === 'down' ? 0.2 : 0.7)) * unit : floor;
        m.freeze = impactOf(key.fx, m.power ?? m.move.rules.power).freezeMs;
        m.onImpact(key.fx, m.impacts === 0, x, y);
        m.impacts += 1;
      }
    }
    this.follow();
    if (m.ms >= m.end) {
      if (m.keep) {
        // the hold stays on: nobody is stood back up
        const s = this.pair ? this.pairSprite! : attacker.sprite!;
        const freeze = (u: CombatUnit): Frozen => {
          const p = u.sprite!;
          return { sprite: p, x: p.x, y: p.y, rotation: p.rotation, frame: p.frame.name, flip: p.flipX, depth: p.depth };
        };
        const men = this.pair ? null : [freeze(attacker), freeze(target)];
        this.held = { attacker, target, move: m.move.id, dir: m.dir, size: m.unit, x: s.x, floor: s.y, depth: s.depth, ms: 0, men };
      } else {
        this.unwrap(attacker);
        this.untuck(attacker);
        this.untuck(target);
        this.pairSprite?.setVisible(false);
        attacker.sprite!.setVisible(true);
        target.sprite!.setVisible(true);
      }
      this.now = null;
      m.resolve();
    }
  }

  // --- Weapons ---

  private weaponSprite(u: CombatUnit): Phaser.GameObjects.Sprite {
    let s = this.weapons.get(u.uid);
    if (!s) {
      s = this.scene.add.sprite(0, 0, 'weapons', 0).setOrigin(WEAPON_GRIP.x / WEAPON_CELL, WEAPON_GRIP.y / WEAPON_CELL);
      this.weapons.set(u.uid, s);
    }
    return s;
  }

  private hold(u: CombatUnit, name: string, b: BodyPose, w: number, ox: number, floor: number, dir: number, unit: number, depth: number): void {
    const at = heldWeapon(b, w, 1);
    const s = weaponScale(name, unit);
    this.weaponSprite(u)
      .setVisible(true)
      .setFrame(weaponLook(name).cell)
      .setPosition(ox + dir * at.x * unit, floor - at.y * unit)
      .setScale(at.flip !== dir < 0 ? -s : s, s)
      .setAngle(at.angle * dir)
      .setDepth(depth);
  }

  /** Between moves a man keeps hold of the weapon he last swung. */
  carryWeapons(units: CombatUnit[]): void {
    for (const u of units) {
      const s = u.sprite;
      const busy = this.now?.attacker === u && this.now.walk >= this.now.walkMs;
      if (busy && this.now?.weapon) continue;
      const p = NAME_OF.get(Number(s?.frame.name)) ?? 'stand';
      // Only on his feet with his hands free: nobody applies a hold with a trash can under his arm
      const handsFree = !busy && (p === 'stand' || p === 'step1' || p === 'step2' || p.startsWith('walk_') || p.startsWith('run_'));
      if (!u.holding || !s?.visible || !handsFree || u.stance === 'down' || u.ko) {
        this.weapons.get(u.uid)?.setVisible(false);
        continue;
      }
      const dir = s.flipX ? -1 : 1;
      // Behind him, so his fist closes over the handle
      this.hold(u, u.holding, { p, x: 0, y: 0, r: 0, f: 1 }, carryAngle(u.holding), s.x, s.y, dir, u.visibleHeight, s.depth - 0.5);
    }
  }

  // --- Referee ---

  /** He works matches in a ring. Outside one he is not there at all. */
  showReferee(on: boolean): void {
    this.referee.setVisible(on);
  }

  layoutReferee(unit: number): void {
    this.refUnit = unit;
    this.referee.setScale((unit * 0.97) / REF_STANDING_PX);
    if (!this.now && !this.camGoal) this.refereeHome(0);
  }

  refereeHome(ms = 320): void {
    const g = this.ring;
    this.refereeTo((g.left + g.right) / 2, g.top + (g.bottom - g.top) * 0.06, REF.STAND, ms);
  }

  refereeTo(x: number, y: number, frame: number, ms = 320, faceLeft = false): Promise<void> {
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

  refereeShows(frame: number, faceLeft?: boolean, depth?: number): void {
    this.referee.setFrame(frame);
    if (faceLeft !== undefined) this.referee.setFlipX(faceLeft);
    if (depth !== undefined) this.referee.setDepth(depth);
  }

  get refereeX(): number {
    return this.referee.x;
  }

  // --- Camera ---

  /** Pushes in on a spot, or on nothing to show the whole ring again. */
  focus(at: { x: number; y: number; spread?: number } | null): void {
    if (!at) {
      this.camGoal = null;
      return;
    }
    const { top, bottom, width } = this.view;
    const close = clamp((0.56 * (bottom - top)) / this.refUnit, 1.1, 2.3);
    const wide = (width * 0.94) / Math.max(1, (at.spread ?? 0) + this.refUnit * 2);
    this.camGoal = { x: at.x, y: at.y, z: clamp(wide, 1, close) };
  }

  private follow(): void {
    const m = this.now;
    if (!m) return;
    const a = this.middle(m.attacker);
    const d = this.middle(m.target);
    this.focus({ x: (a.x + d.x) / 2, y: (a.y + d.y) / 2, spread: Math.abs(a.x - d.x) });
  }

  private moveCamera(dtMs: number): void {
    const { top, bottom, width } = this.view;
    const sx = width / 2;
    const sy = (top + bottom) / 2;
    const goal = this.camGoal ?? { x: sx, y: sy, z: 1 };
    const k = 1 - Math.exp(-dtMs / (this.camGoal ? 150 : 210));
    const c = this.cam;
    c.z += (goal.z - c.z) * k;
    c.x += (goal.x - c.x) * k;
    c.y += (goal.y - c.y) * k;
    if (!this.camGoal && c.z < 1.004) Object.assign(c, { z: 1, x: sx, y: sy });
    const x = clamp(c.x, width / 2 / c.z, width - width / 2 / c.z);
    const y = Math.min(c.y, bottom - (bottom - sy) / c.z);
    const main = this.scene.cameras.main;
    main.setZoom(c.z);
    main.setScroll(x - main.width / 2 - (sx - main.width / 2) / c.z, y - main.height / 2 - (sy - main.height / 2) / c.z);
  }

  /** Between turns they stay as the hold left them, and rock while he strains. */
  private holdStill(dt: number): void {
    const h = this.held!;
    h.ms = Math.max(0, h.ms - dt);
    // shake what is on screen: another picture or pose is often a man standing up
    const shake = h.ms > 0 ? Math.sin(h.ms / 30) * h.size * 0.02 : 0;
    if (h.men) {
      for (const m of h.men) m.sprite.setPosition(m.x + shake, m.y).setRotation(m.rotation).setFrame(m.frame).setFlipX(m.flip).setDepth(m.depth);
      return;
    }
    this.placePair(h.move, HELD_PICTURE, h.dir, h.size, h.x + shake, h.floor, h.depth);
    this.pairSprite!.setVisible(true);
    // nothing else may stand them up while they are tangled
    h.attacker.sprite?.setVisible(false);
    h.target.sprite?.setVisible(false);
  }

  update(deltaMs: number): void {
    const dt = Math.min(deltaMs, 50);
    if (this.now) this.step(this.now, dt);
    else if (this.held) this.holdStill(dt);
    this.moveCamera(dt);
  }
}
