import type Phaser from 'phaser';
import { matchFiles, resultOf } from '../../data/moveFile/catalogue';
import { is3DMove } from '../../data/moves/threeD';
import { HELD_MS, IMPACT_MS } from '../../data/moves/threeDImpact';
import { fireImpact } from './impactCue';
import { nextFileClipTime } from './frameClock';
import { startWrench, updateWrench, type WrenchState } from './heldWrench';
import { impactOf } from '../../systems/impact';
import { POSE, runFrame, walkFrame } from '../../systems/paperDoll';
import type { CombatUnit } from '../BattleScene';
import { PAIR_FLOOR, PAIR_H, PAIR_W, PX_PER_METRE, pairGraphicsAvailable, type PairScene } from '../three/pairRenderer';
import type { StageCamera } from './camera';
import { focusNativeMove, nativeVerticalFit } from './nativeCamera';
import { includePairWorldBounds, type PairBoundsX } from '../three/pairBounds';
import type { Leg, Running } from './nativeRun';
import { reflowNative } from './nativeReflow';
import { restoreFileEnds } from './fileEnds';
import { divePlacement } from './divePlacement';
import { SETTLE_MS, settleFor, settleFrame, staysDown } from './settle';
import { clamp, ROPE_GIVE_MS, type PlayOptions, type RingGeometry } from './types';
import { stagePixelsPerMetre } from '../three/modelScale';
import { authoredPlacementRequired, loadNativeScene, NativePreparation, type NativeRequest } from './nativePreparation';
import { fitNativePlacement } from './nativeRingFit';
const A_AT = -0.3;
const B_AT = 0.53;
const EDGE = 0.9;
const WALK_MS_PER_METRE = 230;
const RUN_MS_PER_METRE = 150;
const STEP_MS = 120;
const BLOCK_MS = 420;
const DEPTH = 1202;
const KEY = 'model_pair';
export class ModelMoves {
  private now: Running | null = null;
  private held: (Running & WrenchState) | null = null;
  private sprite?: Phaser.GameObjects.Sprite;
  private canvas = document.createElement('canvas');
  private disposed = false;
  private preparation = new NativePreparation((o) => loadNativeScene(this.canvas, o));
  private releasePending?: Promise<void>;
  private releasedScenes = new WeakSet<PairScene>();
  constructor(private scene: Phaser.Scene) {
    this.canvas.width = PAIR_W;
    this.canvas.height = PAIR_H;
  }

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

  prepare(o: NativeRequest, ring: RingGeometry): Promise<boolean> {
    return this.preparation.check(o, ring);
  }

  async play(o: PlayOptions, ring: RingGeometry): Promise<boolean | 'no-room'> {
    const a = o.attacker.sprite;
    const t = o.target.sprite;
    if (!a || !t) return false;
    const file = matchFiles.get(o.move.id);
    const result = file && resultOf(file, o.outcome);
    const prepared = this.preparation.take(o);
    const scene = prepared?.scene ?? (await loadNativeScene(this.canvas, o));
    if (this.disposed) {
      scene?.dispose();
      // Shutdown abandons this turn; do not resume its awaiting damage/turn handler.
      return new Promise<boolean>(() => {});
    }
    if (!scene) return false;
    const dir = o.attacker.team === 'player' ? 1 : -1;
    const metre = stagePixelsPerMetre(o.attacker.unitScale);
    const baseFloor = o.target.homeY;
    let floor = baseFloor;
    const initial = scene.file ? scene.draw(0) : { a: A_AT, b: B_AT, up: { a: 1, b: 1 } };
    const dive =
      file && result && o.move.group === 'diving' && result.poses[0]?.attacker.hips.from === 'corner'
        ? divePlacement(file, result, ring, dir, metre, t.x, initial.b, floor)
        : undefined;
    const preferred = t.x - dir * initial.b * metre;
    const envelope =
      !dive && authoredPlacementRequired(o, ring) ? (prepared?.bounds ?? scene.placementBounds?.()) : undefined;
    const fitted = envelope && fitNativePlacement(preferred, floor, metre, dir, ring, envelope);
    if (envelope && !fitted) {
      scene.dispose();
      return 'no-room';
    }
    floor = fitted?.floor ?? floor;
    const origin =
      dive?.origin ?? fitted?.origin ?? clamp(preferred, ring.left + EDGE * metre, ring.right - EDGE * metre);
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
    if (fitted && legs[0]) legs[0].ms = Math.max(legs[0].ms, target.ms, Math.abs(floor - baseFloor) * 2);
    return new Promise((resolve) => {
      this.now = {
        o,
        scene,
        dir,
        metre,
        anchor: { attackerX: o.attacker.homeX, targetX: o.target.homeX },
        envelope,
        baseFloor: fitted ? baseFloor : undefined,
        entryFloor: fitted ? { attacker: a.y, defender: t.y } : undefined,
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
    this.preparation.dispose();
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
    if (this.held) startWrench(this.held, ms);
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
    // h.clip is the actual displayed wrench sample; rejoin heldPose forward before the release tail.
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

  private show(m: Running, shake = 0, fit = false): boolean {
    const hips = m.scene.draw(m.clip, m.dive?.at(m.clip), m.dive?.cameraX, fit);

    if (!pairGraphicsAvailable()) return false;
    m.hips = hips;
    if (hips.boundsX) m.fitX = includePairWorldBounds(m.fitX, hips.boundsX, m.origin, m.dir, m.metre);
    const sprite = this.sheet();
    (this.scene.textures.get(KEY) as Phaser.Textures.CanvasTexture).refresh();
    sprite
      .setPosition(m.origin + m.dir * (hips.cameraX ?? m.dive?.cameraX ?? 0) * m.metre + shake, m.floor)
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
    return true;
  }

  private finish(m: Running): void {
    const place = (u: CombatUnit, x: number) => {
      u.sprite!.setVisible(true).setPosition(
        m.origin + m.dir * x * m.metre,
        m.dive || m.entryFloor ? m.floor : u.sprite!.y
      );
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
    if (m.entryFloor) {
      m.o.attacker.sprite!.y = m.entryFloor.attacker + (m.floor - m.entryFloor.attacker) * k;
      m.o.target.sprite!.y = m.entryFloor.defender + (m.floor - m.entryFloor.defender) * k;
      m.o.attacker.groundY = m.o.attacker.sprite!.y;
      m.o.target.groundY = m.o.target.sprite!.y;
      if (
        m.o.target.stance === 'up' &&
        Math.abs(m.target.to - m.target.from) + Math.abs(m.floor - m.entryFloor.defender) > 4
      )
        m.o.target.sprite!.setFrame(walkFrame(m.ms / STEP_MS));
    }
    const a = m.o.attacker.sprite!.x,
      b = m.o.target.sprite!.x;
    const fitX: PairBoundsX | undefined =
      m.entryFloor && camera.view.fitNativePair
        ? [Math.min(a, b) - m.metre * 0.6, Math.max(a, b) + m.metre * 0.6]
        : undefined;
    camera.focus({
      x: m.origin,
      y: m.floor - m.metre,
      spread: m.metre * 0.8,
      fitX,
      fitY: nativeVerticalFit(camera, m),
    });
    return true;
  }

  update(dt: number, camera: StageCamera, ring?: RingGeometry): { done: boolean; kept: boolean } {
    if (!pairGraphicsAvailable()) return { done: false, kept: false };
    const h = this.held;
    // The existing held picture is unchanged until a real strain; do not redraw a static 3D frame.
    if (h && !this.now) {
      if (ring && reflowNative(h, ring)) {
        this.show(h, 0, Boolean(camera.view?.fitNativePair));
        focusNativeMove(camera, h);
      }
      if (
        !updateWrench(h, dt, (shake) => this.show(h, shake, Boolean(camera.view?.fitNativePair))) &&
        this.sprite?.visible
      ) {
        h.o.attacker.sprite?.setVisible(false);
        h.o.target.sprite?.setVisible(false);
      }
    }
    const m = this.now;
    if (!m) return { done: false, kept: false };
    if (ring && reflowNative(m, ring) && this.sprite?.visible) this.show(m, 0, Boolean(camera.view?.fitNativePair));
    if (m.settle) return this.settling(m, dt);
    if (this.approach(m, dt, camera)) return { done: false, kept: false };
    focusNativeMove(camera, m);
    if (m.freeze > 0) {
      m.freeze -= dt;
      return { done: false, kept: false };
    }
    if (m.blocked > 0) return this.blocked(m, dt);
    const keep = (!m.scene.file || m.scene.file.held !== undefined) && m.o.keep && m.o.outcome === 'land';
    const end = keep ? (m.scene.file?.held ?? HELD_MS[m.o.move.id] ?? m.impact) : m.scene.length;
    const previousClip = m.clip;
    m.clip = m.scene.file
      ? nextFileClipTime(m.clip, end, dt, m.scene.keys ?? [], m.impact, m.landed)
      : Math.min(end, m.clip + dt);
    // A context lost during render must not pay impact, settle or advance this clock.
    if (this.show(m, 0, Boolean(camera.view?.fitNativePair)) === false) {
      m.clip = previousClip;
      return { done: false, kept: false };
    }
    if (camera.view?.fitNativePair && m.fitX) focusNativeMove(camera, m);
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
