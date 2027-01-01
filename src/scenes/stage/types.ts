import type { Move } from '../../data/moveFile/move';
// What the stage is asked to play, and what it keeps while playing it.
import type { MoveSound } from './impactCue';
import type Phaser from 'phaser';
import type { MoveSpec, RingAnchors } from '../../data/moves';
import type { CombatUnit } from '../BattleScene';

/** How long a man sinks into the ropes before they throw him back, and how far, in body heights. */
export const ROPE_GIVE_MS = 260;
export const ROPE_GIVE = 0.2;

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
  /** Unclipped projected span between the real side ropes at ground depth. */
  interiorAt?: (y: number) => readonly [number, number];
  /** World-depth mapping of the baked ring, provided only for its actual projection. */
  nativeDepth?: { at(y: number): number; floor(z: number): number; halfX: number; halfZ: number };
  /** Official can move independently through the projected ring depth; fighters keep one shared clip metre. */
  refereeMetreAt?: (y: number) => number;
}

export type Outcome = 'land' | 'dodge' | 'block';

export interface PlayOptions {
  attacker: CombatUnit;
  target: CombatUnit;
  move: MoveSpec;
  /** Explicit internal stage-only animation; never registered as a selectable move. */
  internalFile?: Move;
  /** Explicit native drag from an existing grounded anchor to open mat. */
  groundedTravel?: { direction: 1 | -1 };
  outcome: Outcome;
  weapon?: string;
  onImpact: (kind: 'hit' | 'slam', first: boolean, x: number, y: number, cue?: MoveSound) => void;
  onWhiff?: (cue?: MoveSound) => void;
  /** A man has run into the side ropes at this x. */
  onRope?: (x: number) => void;
  /** A hold that stays on afterwards. */
  keep?: boolean;
  /** How hard it lands, when not the move's own power (specials, weapons). */
  power?: number;
  /** Actual damage calculated by match rules, used only for authored presentation. */
  impactDamage?: number;
  reduceImpactMotion?: boolean;
  /** A true brawl knockout begins at the hit, not ordinary wrestling damage. */
  defenderKnockout?: boolean;
  /** Scripted specials and weapons keep their own placement paths. */
  fitRing?: boolean;
}

export interface Playing extends PlayOptions {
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

export interface Frozen {
  sprite: Phaser.GameObjects.Sprite;
  x: number;
  y: number;
  rotation: number;
  frame: string | number;
  flip: boolean;
  depth: number;
}

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const smooth = (t: number) => t * t * (3 - 2 * t);

/** A hold that is still on: the two stay tangled, between turns, until it is let go. */
export type Held = {
  attacker: CombatUnit;
  target: CombatUnit;
  move: string;
  dir: 1 | -1;
  size: number;
  x: number;
  floor: number;
  depth: number;
  ms: number;
  men: Frozen[] | null;
};
