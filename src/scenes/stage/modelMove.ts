// A 3D move played in the 2D ring: he walks in (off the ropes first for a running move), the two
// clips play as one picture, it lands, and both men are left where the clips put them.
import type Phaser from 'phaser';
import { matchFiles, resultOf } from '../../data/moveFile/catalogue';
import { is3DMove } from '../../data/moves/threeD';
import { HELD_MS, IMPACT_MS } from '../../data/moves/threeDImpact';
import { fireImpact } from './impactCue';
import { nextFileClipTime } from './frameClock';
import { impactOf } from '../../systems/impact';
import { POSE, runFrame, walkFrame } from '../../systems/paperDoll';
import type { CombatUnit } from '../BattleScene';
import { PAIR_FLOOR, PAIR_H, PAIR_W, PX_PER_METRE, pairScene, type PairScene } from '../three/pairRenderer';
import type { StageCamera } from './camera';
import { restoreFileEnds } from './fileEnds';
import { divePlacement } from './divePlacement';
import { SETTLE_MS, settleFor, settleFrame, staysDown, type Settle } from './settle';
import { clamp, ROPE_GIVE_MS, type PlayOptions, type RingGeometry } from './types';

/** Where the clips stand the two men, in metres from the spot they share. */
const A_AT = -0.3;
const B_AT = 0.53;
/** Height of a man in the clips, to match him to his picture on the mat. */
const MAN_METRES = 1.85;
/** Room kept between the shared spot and the edge of the mat, in metres. */
const EDGE = 0.9;
const WALK_MS_PER_METRE = 230;
const RUN_MS_PER_METRE = 150;
const STEP_MS = 120;
const BLOCK_MS = 420;
const DEPTH = 1202;
const KEY = 'model_pair';

interface Leg {
  from: number;
  to: number;
  ms: number;
}

interface Running {
  o: PlayOptions;
  scene: PairScene;
  dir: 1 | -1;
  /** Screen pixels to a metre of the clips. */
  metre: number;
  origin: number;
  floor: number;
  dive?: ReturnType<typeof divePlacement>;
  /** The way in: a walk, or a run to the ropes and back. */
  legs: Leg[];
  target: Leg;
  ms: number;
  clip: number;
  impact: number;
  landed: boolean;
  freeze: number;
  blocked: number;
  hips: { a: number; b: number; up: { a: number; b: number } };
  /** After the clip: who is still falling or getting up, and for how long so far. */
  settle?: { who: Settle; ms: number };
  resolve: () => void;
}

export class ModelMoves {
  private now: Running | null = null;
  private held: (Running & { strain: number }) | null = null;
  private sprite?: Phaser.GameObjects.Sprite;
  private canvas = document.createElement('canvas');
  private disposed = false;
  private releasePending?: Promise<void>;
  private releasedScenes = new WeakSet<PairScene>();

  constructor(private scene: Phaser.Scene) {
    this.canvas.width = PAIR_W;
    this.canvas.height = PAIR_H;
  }

  /** Both are 3D men and the move is built. Weapons and everything else are played the old way. */
  takes(o: PlayOptions): boolean {
    const file = matchFiles.get(o.move.id);
    if (file) return file.status === 'ready';
    return Boolean(!o.weapon && is3DMove(o.move.id) && o.attacker.appearance.model && o.target.appearance.model);
  }

  get playing(): boolean {
    return this.now !== null;
  }

  representsUnit(unit: CombatUnit): boolean {
    const m = this.now ?? this.held;
    if (!m || !this.sprite?.visible) return false;
    // The old solo dodge clip contains only the attacker.
    const solo = !m.scene.file && m.o.outcome === 'dodge';
    return m.o.attacker === unit || (!solo && m.o.target === unit);
  }

  async play(o: PlayOptions, ring: RingGeometry): Promise<boolean> {
    const a = o.attacker.sprite;
    const t = o.target.sprite;
    if (!a || !t) return false;
    const file = matchFiles.get(o.move.id);
    const result = file && resultOf(file, o.outcome);
    const solo = !file && o.outcome === 'dodge';
    const scene = await pairScene(
      this.canvas,
      o.move.id,
      o.attacker.appearance.model,
      solo ? null : o.target.appearance.model,
      file && result
        ? {
            move: file,
            result,
            state: {
              attackerOutCold: o.attacker.outCold,
              defenderOutCold: o.target.outCold,
              defenderKnockout: o.defenderKnockout,
            },
          }
        : undefined
    ).catch((error) => (console.error('3D move unavailable:', error), null));
    if (this.disposed) {
      scene?.dispose();
      // Shutdown abandons this turn; do not resume its awaiting damage/turn handler.
      return new Promise<boolean>(() => {});
    }
    if (!scene) return false;
    const dir = o.attacker.team === 'player' ? 1 : -1;
    const metre = (o.attacker.visibleHeight + o.target.visibleHeight) / 2 / MAN_METRES;
    const floor = o.target.homeY;
    const initial = scene.file ? scene.draw(0) : { a: A_AT, b: B_AT, up: { a: 1, b: 1 } };
    const dive =
      file && result && o.move.group === 'diving' && result.poses[0]?.attacker.hips.from === 'corner'
        ? divePlacement(file, result, ring, dir, metre, t.x, initial.b, floor)
        : undefined;
    const origin =
      dive?.origin ?? clamp(t.x - dir * initial.b * metre, ring.left + EDGE * metre, ring.right - EDGE * metre);
    const start = origin + dir * initial.a * metre;
    const leg = (from: number, to: number, perMetre: number): Leg => ({
      from,
      to,
      ms: clamp((Math.abs(to - from) / metre) * perMetre, 1, 900),
    });
    let legs = dive ? [] : [leg(a.x, start, WALK_MS_PER_METRE)];
    if (!file && o.move.group === 'running') {
      // off the ropes behind him
      const rope =
        dir > 0 ? (ring.ropeAt?.(floor) ?? ring.left) : ring.left + ring.right - (ring.ropeAt?.(floor) ?? ring.left);
      legs = [leg(a.x, rope, RUN_MS_PER_METRE), leg(rope, start, RUN_MS_PER_METRE)];
    }
    const target = leg(t.x, origin + dir * initial.b * metre, WALK_MS_PER_METRE);
    return new Promise((resolve) => {
      this.now = {
        o,
        scene,
        dir,
        metre,
        origin,
        floor,
        dive,
        legs,
        target,
        ms: 0,
        clip: 0,
        impact: scene.file
          ? (scene.file.impact ?? scene.length)
          : Math.min(IMPACT_MS[o.move.id] ?? scene.length / 2, scene.length - 1),
        landed: false,
        freeze: 0,
        blocked: 0,
        hips: initial,
        resolve: () => resolve(true),
      };
      a.setVisible(true);
      t.setVisible(true);
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.now) this.release(this.now);
    if (this.held) this.release(this.held);
    this.now = null;
    this.held = null;
    this.releasePending = undefined;
    const textures = this.scene.textures;
    if (textures.exists(KEY) && textures.get(KEY).getSourceImage() === this.canvas) textures.remove(KEY);
    this.sprite = undefined;
    this.canvas.width = this.canvas.height = 1;
  }

  private release(m: Running): void {
    if (this.releasedScenes.has(m.scene)) return;
    this.releasedScenes.add(m.scene);
    m.scene.dispose();
  }

  strain(ms: number): void {
    if (this.held) this.held.strain = ms;
  }

  /** Resume a native held clip at its exact release tail; never replay its impact or resolve the original turn again. */
  unlock(fast = false): Promise<void> | undefined {
    const pending = this.releasePending;
    if (pending) {
      if (fast && this.now) {
        const m = this.now;
        this.now = null;
        this.finish(m);
        m.resolve();
      }
      return pending;
    }
    const held = this.held;
    this.held = null;
    if (!held) return;
    if (fast || !held.scene.file || held.clip >= held.scene.length) {
      this.finish(held);
      return;
    }
    this.releasePending = new Promise((resolve) => {
      this.now = {
        ...held,
        o: { ...held.o, keep: false },
        legs: [],
        landed: true,
        freeze: 0,
        blocked: 0,
        resolve: () => {
          this.releasePending = undefined;
          resolve();
        },
      };
    });
    return this.releasePending;
  }

  private sheet(): Phaser.GameObjects.Sprite {
    const textures = this.scene.textures;
    if (!textures.exists(KEY)) textures.addCanvas(KEY, this.canvas);
    this.sprite ??= this.scene.add
      .sprite(0, 0, KEY)
      .setOrigin(0.5, 1 - (PAIR_FLOOR * PX_PER_METRE) / PAIR_H)
      .setVisible(false);
    return this.sprite;
  }

  private show(m: Running, shake = 0): void {
    m.hips = m.scene.draw(m.clip, m.dive?.at(m.clip), m.dive?.cameraX);
    const sprite = this.sheet();
    (this.scene.textures.get(KEY) as Phaser.Textures.CanvasTexture).refresh();
    sprite
      .setPosition(m.origin + m.dir * (m.dive?.cameraX ?? 0) * m.metre + shake, m.floor)
      .setScale(m.metre / PX_PER_METRE)
      .setFlipX(m.dir < 0)
      .setDepth(DEPTH)
      .setVisible(true);
    const solo = !m.scene.file && m.o.outcome === 'dodge';
    m.o.attacker.sprite!.setVisible(false);
    m.o.target.sprite!.setVisible(solo);
    const under = (u: CombatUnit, x: number) => u.shadow?.setPosition(m.origin + m.dir * x * m.metre, m.floor);
    under(m.o.attacker, m.hips.a);
    if (!solo) under(m.o.target, m.hips.b);
  }

  private finish(m: Running): void {
    const place = (u: CombatUnit, x: number) => {
      u.sprite!.setVisible(true).setPosition(m.origin + m.dir * x * m.metre, m.dive ? m.floor : u.sprite!.y);
    };
    place(m.o.attacker, m.hips.a);
    if (m.scene.file || m.o.outcome === 'land') place(m.o.target, m.hips.b);
    else m.o.target.sprite!.setVisible(true);
    if (m.scene.file) restoreFileEnds(m.scene.file, m.o.attacker, m.o.target);
    else if (staysDown(m.o.move.rules.leaves, m.o.outcome, m.hips.up)) m.o.target.sprite!.setFrame(POSE.FLAT);
    this.sprite?.setVisible(false);
    this.release(m);
  }

  /** The walk or run in, one picture at a time. True while they are still on their way. */
  private approach(m: Running, dt: number, camera: StageCamera): boolean {
    const total = m.legs.reduce((sum, l) => sum + l.ms, 0);
    if (m.ms >= total) return false;
    const before = m.ms;
    m.ms = Math.min(total, m.ms + dt);
    let gone = 0;
    for (const [i, l] of m.legs.entries()) {
      if (m.ms <= gone + l.ms) {
        const running = m.legs.length > 1;
        const x = l.from + (l.to - l.from) * ((m.ms - gone) / l.ms);
        m.o.attacker
          .sprite!.setPosition(x, m.o.attacker.sprite!.y)
          .setFlipX(l.to < l.from)
          .setFrame(running ? runFrame(m.ms / (STEP_MS * 0.75)) : walkFrame(m.ms / STEP_MS));
        if (running && i === 1 && before < gone) m.o.onRope?.(l.from);
        break;
      }
      gone += l.ms;
    }
    const k = m.ms / total;
    m.o.target.sprite!.x = m.target.from + (m.target.to - m.target.from) * k;
    camera.focus({ x: m.origin, y: m.floor - m.metre, spread: m.metre * 0.8 });
    return true;
  }

  update(dt: number, camera: StageCamera): { done: boolean; kept: boolean } {
    const h = this.held;
    // The existing held picture is unchanged until a real strain; do not redraw a static 3D frame.
    if (h && !this.now) {
      if (h.strain > 0) {
        h.strain = Math.max(0, h.strain - dt);
        this.show(h, h.strain > 0 ? Math.sin(h.strain / 30) * h.metre * 0.04 : 0);
      } else if (this.sprite?.visible) {
        h.o.attacker.sprite?.setVisible(false);
        h.o.target.sprite?.setVisible(false);
      }
    }
    const m = this.now;
    if (!m) return { done: false, kept: false };
    if (m.settle) return this.settling(m, dt);
    if (this.approach(m, dt, camera)) return { done: false, kept: false };
    if (m.dive) {
      const mid = camera.view.width / 2;
      const top = Math.min(m.dive.postY - m.o.attacker.visibleHeight, m.floor - m.metre * 3.6);
      camera.focus({
        x: mid,
        y: (top + m.floor) / 2,
        spread: 2 * Math.max(Math.abs(m.dive.postX - mid), Math.abs(m.target.from - mid)),
        height: m.floor - top,
        minZoom: 0.5,
      });
    } else camera.focus({ x: m.origin, y: m.floor - m.metre, spread: m.metre * 0.8 });
    if (m.freeze > 0) {
      m.freeze -= dt;
      return { done: false, kept: false };
    }
    if (m.blocked > 0) return this.blocked(m, dt);
    const keep = (!m.scene.file || m.scene.file.held !== undefined) && m.o.keep && m.o.outcome === 'land';
    const end = keep ? (m.scene.file?.held ?? HELD_MS[m.o.move.id] ?? m.impact) : m.scene.length;
    m.clip = m.scene.file
      ? nextFileClipTime(m.clip, end, dt, m.scene.keys ?? [], m.impact, m.landed)
      : Math.min(end, m.clip + dt);
    this.show(m);
    // a grapple is stopped before he has the man off his feet
    if (!m.scene.file && m.o.outcome === 'block' && m.clip >= Math.min(m.impact * 0.5, 450)) {
      m.blocked = BLOCK_MS;
      m.o.onWhiff?.();
    } else fireImpact(m, m.o.outcome, m.scene.file?.sound, (cue) => this.hit(m, cue), m.o.onWhiff);
    if (m.clip < end) return { done: false, kept: false };
    const who = keep || m.scene.file ? {} : settleFor(m.o.move.group, m.o.move.rules.leaves, m.o.outcome, m.hips.up);
    if (who.attacker || who.target) {
      this.finish(m);
      m.settle = { who, ms: 0 };
      return this.settling(m, 0);
    }
    this.now = null;
    if (keep) this.held = { ...m, strain: 0 };
    else this.finish(m);
    m.resolve();
    return { done: true, kept: Boolean(keep) };
  }

  /** The fall or the getting up that the clips left out. */
  private settling(m: Running, dt: number): { done: boolean; kept: boolean } {
    const s = m.settle!;
    s.ms = Math.min(SETTLE_MS, s.ms + dt);
    const share = s.ms / SETTLE_MS;
    const { attacker, target } = s.who;
    if (attacker) m.o.attacker.sprite!.setFrame(settleFrame(attacker, share, attacker === 'fall'));
    if (target) m.o.target.sprite!.setFrame(settleFrame(target, share, false));
    if (s.ms < SETTLE_MS) return { done: false, kept: false };
    this.now = null;
    m.resolve();
    return { done: true, kept: false };
  }

  private hit(m: Running, cue = m.scene.file?.sound): void {
    const slam = ['grapple', 'behind', 'ground'].includes(m.o.move.group);
    const kind = (m.scene.file ? m.scene.file.sound === 'slam' : slam) ? 'slam' : 'hit';
    const power = m.o.power ?? m.o.move.rules.power;
    m.freeze = impactOf(kind, power).freezeMs;
    const x = m.origin + m.dir * m.hips.b * m.metre;
    m.o.onImpact(kind, true, x, m.floor - (slam ? 0 : 1.2 * m.metre), cue);
  }

  /** The other man throws him off. */
  private blocked(m: Running, dt: number): { done: boolean; kept: boolean } {
    this.sprite?.setVisible(false);
    const { attacker, target } = m.o;
    attacker
      .sprite!.setVisible(true)
      .setPosition(m.origin + m.dir * (A_AT - 0.3) * m.metre, attacker.sprite!.y)
      .setFrame(POSE.HURT);
    target.sprite!.setVisible(true).setFrame(POSE.STRIKE);
    m.blocked -= Math.max(dt, ROPE_GIVE_MS / 20);
    if (m.blocked > 0) return { done: false, kept: false };
    this.now = null;
    this.release(m);
    m.resolve();
    return { done: true, kept: false };
  }
}
