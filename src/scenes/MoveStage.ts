import { BattleDebugTrail } from './stage/battleDebug';
import { localDevEnabled } from '../systems/devPlaytest';
import { matchFiles, resultOf } from '../data/moveFile/catalogue';
import type Phaser from 'phaser';
import type { CombatUnit } from './BattleScene';
import { StageCamera, type StageFocus } from './stage/camera';
import { perchBounds } from './stage/perchCamera';
import { BodyLayers } from './stage/layers';
import { ModelMoves } from './stage/modelMove';
import { modelFrameDelta } from './stage/frameClock';
import { PairPictures } from './stage/pairPictures';
import { HELD_PICTURE } from './stage/plan';
import { Referee, REF } from './stage/referee';
import type { RefereeFrame } from '../data/refereeAsset';
import { stepMove } from './stage/step';
import type { Held, Playing, PlayOptions, RingGeometry } from './stage/types';
import { HeldWeapons } from './stage/weapons';

export { REF };
export { ROPE_GIVE, ROPE_GIVE_MS } from './stage/types';
export type { Outcome, PlayOptions, RingGeometry } from './stage/types';

/** A quarter of how long a strain lasts. */
const STRAIN_MS = 260;

/**
 * Everything that performs in the ring: plays move data on two wrestlers, puts weapons in hands, runs the
 * referee, and moves the camera. The whole ring is in view until something happens.
 */
export class MoveStage {
  ring: RingGeometry = {
    left: 0,
    right: 1,
    top: 0,
    bottom: 1,
    postLeft: 0,
    postRight: 1,
    postY: 0,
  };
  private now: Playing | null = null;
  private camera: StageCamera;
  private referee: Referee;
  private weapons: HeldWeapons;
  private layers: BodyLayers;
  private pictures: PairPictures;
  private models: ModelMoves;
  private debugTrail = localDevEnabled() ? new BattleDebugTrail() : undefined;
  /** A hold that is still on: the two stay tangled, between turns, until it is let go. */
  private held: Held | null = null;

  constructor(scene: Phaser.Scene) {
    this.referee = new Referee(scene);
    this.camera = new StageCamera(scene, () => this.referee.unit);
    this.weapons = new HeldWeapons(scene);
    this.layers = new BodyLayers(scene);
    this.pictures = new PairPictures(scene);
    this.models = new ModelMoves(scene);
  }

  resumeGraphics(): void {
    this.models.resumeGraphics();
  }

  /** Called when the battle scene shuts down; never settle cancelled moves into a later match. */
  dispose(): void {
    this.models.dispose();
    this.now = null;
    this.held = null;
  }

  /** The part of the screen between the health bars and the menu. */
  get view(): StageCamera['view'] {
    return this.camera.view;
  }

  set view(view: StageCamera['view']) {
    this.camera.view = view;
  }

  get zoom(): number {
    return this.camera.zoom;
  }

  get playing(): boolean {
    return this.now !== null || this.models.playing;
  }

  /** A live source-model picture currently replaces this man's individual support sprite. */
  representsUnit(unit: CombatUnit): boolean {
    return this.models.representsUnit(unit);
  }

  // --- Moves ---

  /** Exact projected pair extent at its current held frame, for the pin count camera. */
  heldNativeBounds() {
    return this.models.heldBounds();
  }

  /** Ends a locked hold: the two are themselves again. */
  unlock(fast = false): Promise<void> | undefined {
    const pending = this.models.unlock(fast);
    const held = this.held;
    if (!held) return pending;
    this.held = null;
    this.layers.unwrap(held.attacker);
    this.layers.untuck(held.attacker);
    this.layers.untuck(held.target);
    this.pictures.sprite?.setVisible(false);
    held.attacker.sprite?.setVisible(true);
    held.target.sprite?.setVisible(true);
    return pending;
  }

  /** Makes him strain against the hold, for a turn spent in it. */
  strain(): void {
    this.models.strain(STRAIN_MS * 4);
    if (this.held) this.held.ms = STRAIN_MS * 4;
  }

  /** Refuse an ordinary authored clip before paying the turn if no safe projected rope staging is possible. */
  prepare(o: Parameters<ModelMoves['prepare']>[0]): Promise<boolean> {
    return this.models.prepare(o, this.ring);
  }

  groundSpace(o: Parameters<ModelMoves['groundSpace']>[0]) {
    return this.models.groundSpace(o, this.ring);
  }

  warmGroundSpace(o: Parameters<ModelMoves['warmGroundSpace']>[0]) {
    return this.models.warmGroundSpace(o, this.ring);
  }

  debugHistory() {
    return this.debugTrail?.read() ?? [];
  }

  private playModel(o: PlayOptions, file?: ReturnType<typeof matchFiles.get>) {
    return this.debugTrail
      ? this.debugTrail.play(o, file ? resultOf(file, o.outcome) : undefined, (wrapped) =>
          this.models.play(wrapped, this.ring)
        )
      : this.models.play(o, this.ring);
  }

  async play(o: PlayOptions, retried = false): Promise<boolean> {
    const pending = this.unlock();
    if (pending) await pending;
    const file = o.internalFile ?? matchFiles.get(o.move.id);
    if (file) {
      if (!o.internalFile && file.status !== 'ready') throw new Error(file.name + ' is not ready for matches.');
      // Count, held submission and special/dirty-action gestures own the referee.
      const watches = o.fitRing && file.category !== 'hold' && !o.keep && !o.weapon;
      const x = (man: CombatUnit) => man.sprite?.x ?? man.homeX;
      if (watches) this.referee.watch(this.ring, x(o.attacker), x(o.target));
      return this.playModel(o, file).then((played) => {
        if (played === 'no-room') return false;
        if (played) {
          if (watches) {
            const result = resultOf(file, o.outcome);
            if (result?.defenderEnds === 'down') this.referee.watch(this.ring, x(o.attacker), x(o.target), true);
            else if (result?.attackerEnds === 'down') this.referee.watch(this.ring, x(o.target), x(o.attacker), true);
          }
          return true;
        }
        throw new Error(file.name + ' has no 3D animation data. Build it in the move editor.');
      });
    }
    if (!retried && this.models.takes(o)) {
      return this.playModel(o, file).then((played) => {
        if (played === 'no-room') return false;
        if (played) return true;
        throw new Error(o.move.name + ' has no 3D animation data. Build it in the move editor.');
      });
    }
    throw new Error(o.move.name + ' is not a 3D move.');
  }

  /** Between moves a man keeps hold of the weapon he last swung. */
  carryWeapons(units: CombatUnit[]): void {
    this.weapons.carry(units, this.now);
  }

  /** Between turns they stay as the hold left them, and rock while he strains. */
  private holdStill(dt: number): void {
    const h = this.held!;
    h.ms = Math.max(0, h.ms - dt);
    // shake what is on screen: another picture or pose is often a man standing up
    const shake = h.ms > 0 ? Math.sin(h.ms / 30) * h.size * 0.02 : 0;
    if (h.men) {
      for (const m of h.men)
        m.sprite
          .setPosition(m.x + shake, m.y)
          .setRotation(m.rotation)
          .setFrame(m.frame)
          .setFlipX(m.flip)
          .setDepth(m.depth);
      return;
    }
    this.pictures.place(h.move, HELD_PICTURE, h.dir, h.size, h.x + shake, h.floor, h.depth);
    this.pictures.sprite!.setVisible(true);
    // nothing else may stand them up while they are tangled
    h.attacker.sprite?.setVisible(false);
    h.target.sprite?.setVisible(false);
  }

  // --- Referee ---

  /** He works matches in a ring. Outside one he is not there at all. */
  showReferee(on: boolean): void {
    this.referee.show(on);
  }

  layoutReferee(unit: number): void {
    this.referee.layout(unit, this.ring);
    if (!this.playing && !this.camera.aiming) this.refereeHome(0);
  }

  refereeHome(ms = 320): void {
    this.referee.home(this.ring, ms);
  }

  refereeTo(x: number, y: number, frame: RefereeFrame, ms = 320, faceLeft = false): Promise<void> {
    this.referee.endWatchCheck();
    return this.referee.to(x, y, frame, ms, faceLeft);
  }

  refereeShows(frame: RefereeFrame, faceLeft?: boolean, depth?: number): void {
    this.referee.endWatchCheck();
    this.referee.shows(frame, faceLeft, depth);
  }

  get refereeX(): number {
    return this.referee.x;
  }

  // --- Camera ---

  /** Pushes in on a spot, or on nothing to show the whole ring again. */
  focus(at: StageFocus | null): void {
    this.camera.focus(at);
  }

  private step(m: Playing, dtMs: number): void {
    const { ring, layers, pictures, weapons, camera } = this;
    const done = stepMove(m, dtMs, { ring, layers, pictures, weapons, camera });
    if (!done) return;
    this.held = done.held ?? this.held;
    this.now = null;
    m.resolve();
  }

  retainPerch(unit: CombatUnit, canvas: HTMLCanvasElement, inward: 1 | -1, padHeight: number): void {
    this.models.rest.capturePerch(unit, canvas, inward, padHeight, this.ring);
  }

  update(deltaMs: number, rawModelDeltaMs?: number, units: readonly CombatUnit[] = []): void {
    const dt = Math.min(deltaMs, 50);
    if (this.now) this.step(this.now, dt);
    else if (this.held) this.holdStill(dt);
    const modelDelta = rawModelDeltaMs === undefined ? dt : modelFrameDelta(deltaMs, rawModelDeltaMs);
    this.models.update(modelDelta, this.camera, this.ring);
    this.models.syncRest(this.ring);
    if (
      !this.playing &&
      !this.camera.aiming &&
      !units.some((u) => !u.ko && u.activeSlot >= 0 && !u.onApron && (u.down || u.stance === 'down'))
    )
      this.referee.standAfterRecovery(this.ring);
    this.camera.update(
      dt,
      !this.playing && this.view.fitNativePair ? perchBounds(units, this.ring, !this.camera.aiming) : undefined
    );
  }
}
