import { matchFiles } from '../data/moveFile/catalogue';
import type Phaser from 'phaser';
import { PAINTED_FOR_ALL, PAINTED_KEYS } from '../data/moves/painted';
import { PAINTED_WINS } from '../data/moves/pairs/winners';
import { loadPairArt, pairArtReady, PAIR_MOVES, pairKeys } from '../systems/pairArt';
import type { CombatUnit } from './BattleScene';
import { StageCamera } from './stage/camera';
import { BodyLayers } from './stage/layers';
import { ModelMoves } from './stage/modelMove';
import { PairPictures } from './stage/pairPictures';
import { HELD_PICTURE, planMove } from './stage/plan';
import { Referee, REF } from './stage/referee';
import { stepMove } from './stage/step';
import type { Held, Playing, PlayOptions, RingGeometry } from './stage/types';
import { HeldWeapons } from './stage/weapons';

export { REF };
export { ROPE_GIVE, ROPE_GIVE_MS } from './stage/types';
export type { Outcome, PlayOptions, RingGeometry } from './stage/types';

/** A quarter of how long a strain lasts. */
const STRAIN_MS = 260;
/** In trunks: clothed staff have none of the painted moves. */
const bare = (u: CombatUnit) => !u.appearance.outfit;
const plain = (u: CombatUnit) => u.appearance.build === 'average' && bare(u);

/**
 * Everything that performs in the ring: plays move data on two wrestlers, puts weapons in hands, runs the
 * referee, and moves the camera. The whole ring is in view until something happens.
 */
export class MoveStage {
  ring: RingGeometry = { left: 0, right: 1, top: 0, bottom: 1, postLeft: 0, postRight: 1, postY: 0 };
  private now: Playing | null = null;
  private camera: StageCamera;
  private referee: Referee;
  private weapons: HeldWeapons;
  private layers: BodyLayers;
  private pictures: PairPictures;
  private models: ModelMoves;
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

  // --- Moves ---

  /** Ends a locked hold: the two are themselves again. */
  unlock(): void {
    this.models.unlock();
    const held = this.held;
    if (!held) return;
    this.held = null;
    this.layers.unwrap(held.attacker);
    this.layers.untuck(held.attacker);
    this.layers.untuck(held.target);
    this.pictures.sprite?.setVisible(false);
    held.attacker.sprite?.setVisible(true);
    held.target.sprite?.setVisible(true);
  }

  /** Makes him strain against the hold, for a turn spent in it. */
  strain(): void {
    this.models.strain(STRAIN_MS * 4);
    if (this.held) this.held.ms = STRAIN_MS * 4;
  }

  play(o: PlayOptions, retried = false): Promise<void> {
    this.unlock();
    const file = matchFiles.get(o.move.id);
    if (file) {
      if (file.status !== 'ready') throw new Error(file.name + ' is not ready for matches.');
      return this.models.play(o, this.ring).then((played) => {
        if (!played) throw new Error('Could not play the 3D move: ' + file.name);
      });
    }
    if (!retried && this.models.takes(o)) {
      // a clip or a man that will not load leaves the move to the old stage
      return this.models.play(o, this.ring).then((played) => (played ? undefined : this.play(o, true)));
    }
    const atk = o.attacker.sprite;
    const tgt = o.target.sprite;
    const fits = PAINTED_FOR_ALL.has(o.move.id) ? bare : plain;
    // civilians have no painted pair; wrestlers' moves come only from the paintings, fetched when first used
    const lands = o.outcome === 'land';
    let paired =
      PAINTED_WINS.has(o.move.id) &&
      o.move.id in PAIR_MOVES &&
      !o.attacker.appearance.outfit &&
      !o.target.appearance.outfit;
    const builds = [o.attacker.appearance.build, o.target.appearance.build] as const;
    if (paired && !pairArtReady(o.move.id, ...builds)) {
      if (!retried) {
        return loadPairArt(o.move.id, ...builds)
          .catch((error) => console.error(error))
          .then(() => this.play(o, true));
      }
      paired = false;
    }
    this.pictures.pair = null;
    if (paired) {
      // a phone can refuse a canvas this big: then the suplex plays the ordinary way instead of stopping the match
      try {
        this.pictures.pair = this.pictures.paint(o.move.id, o.attacker, o.target);
      } catch (error) {
        console.error(error);
        paired = false;
      }
    }
    const painted = paired
      ? pairKeys(o.move.id, o.move.keys, lands)
      : fits(o.attacker) && fits(o.target)
        ? PAINTED_KEYS[o.move.id]
        : undefined;
    if (painted) o = { ...o, move: { ...o.move, keys: painted } };
    const keys = o.move.keys;
    if (!atk || !tgt || keys.length === 0) return Promise.resolve();
    return new Promise((resolve) => {
      this.now = planMove(o, this.ring, this.pictures.pair !== null, resolve);
      atk.setVisible(true);
      tgt.setVisible(true);
    });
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
    this.referee.layout(unit);
    if (!this.now && !this.camera.aiming) this.refereeHome(0);
  }

  refereeHome(ms = 320): void {
    this.referee.home(this.ring, ms);
  }

  refereeTo(x: number, y: number, frame: number, ms = 320, faceLeft = false): Promise<void> {
    return this.referee.to(x, y, frame, ms, faceLeft);
  }

  refereeShows(frame: number, faceLeft?: boolean, depth?: number): void {
    this.referee.shows(frame, faceLeft, depth);
  }

  get refereeX(): number {
    return this.referee.x;
  }

  // --- Camera ---

  /** Pushes in on a spot, or on nothing to show the whole ring again. */
  focus(at: { x: number; y: number; spread?: number } | null): void {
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

  update(deltaMs: number): void {
    const dt = Math.min(deltaMs, 50);
    if (this.now) this.step(this.now, dt);
    else if (this.held) this.holdStill(dt);
    this.models.update(dt, this.camera);
    this.camera.update(dt);
  }
}
