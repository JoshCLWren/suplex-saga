/**
 * How a wrestling move is stored. The game and the move editor (tools/move-editor) both play this data,
 * so what the editor saves is exactly what a match shows. Keep this file free of Phaser.
 *
 * Distances are in body heights, measured from where the opponent stood when the move began. Positive x
 * is the way the attacker faces and positive y is up. A body turns about its middle; r is degrees, and
 * positive leans it towards positive x.
 */

export const POSE_NAMES = [
  'stand', 'step1', 'step2', 'punch', 'armsup', 'hurt', 'kneel', 'flex', 'reach', 'grip', 'bridge', 'upsidedown',
  'kick', 'folded', 'onback', 'onbelly', 'backturned', 'sitpull', 'bellypulled', 'clothesline', 'windup', 'swing',
  'headlock', 'sit',
  // painted for one move, average build only: see painted.ts
  'ger_a1', 'ger_a2', 'ger_a3', 'ger_a4', 'ger_d1', 'ger_d2', 'ger_d3', 'ger_d4',
  'sup_a1', 'sup_a2', 'sup_a3', 'sup_a4', 'sup_a5', 'sup_a6', 'sup_d1', 'sup_d2', 'sup_d3', 'sup_d4', 'sup_d5', 'sup_d6',
  // the four steps of a walk
  'walk_1', 'walk_2', 'walk_3', 'walk_4',
  // and of a run
  'run_1', 'run_2', 'run_3', 'run_4',
  'ddt_a1', 'ddt_a2', 'ddt_a3', 'ddt_a4', 'ddt_d1', 'ddt_d2', 'ddt_d3', 'ddt_d4',
] as const;
/** 'walk' and 'run' are not painted poses: each plays its four painted steps. */
export type PoseName = (typeof POSE_NAMES)[number] | 'walk' | 'run';

/** Where a man is, which decides what can be done to him. */
export type Stance = 'up' | 'back' | 'down' | 'top';
export const STANCE_LABEL: Record<Stance, string> = {
  up: 'Standing',
  back: 'Turned around',
  down: 'Down',
  top: 'On the top rope',
};

export type Anchor = 'nearRope' | 'farRope' | 'post';
export type Ease = 'steady' | 'speedup' | 'slowdown' | 'smooth' | 'snap';
export type Fx = 'hit' | 'slam' | 'rope' | 'crowd' | 'whoosh';

export interface BodyKey {
  p: PoseName;
  x: number;
  y: number;
  r: number;
  /** 1 faces the other man, -1 is turned away from him. */
  f: 1 | -1;
  /** Measure x (and y, for the post) from part of the ring instead of from the opponent. */
  at?: Anchor;
  /** Extra height in the middle of the movement that ends at this key. */
  arc?: number;
  /** The marked part of this pose (cuts.json) is drawn behind the other man. */
  tuck?: boolean;
  /** This step's own loops. Without them a tucked man uses the ones for his pose. */
  cut?: Loop[];
}

export interface MoveKey {
  /** Milliseconds from the start of the move. */
  t: number;
  a: BodyKey;
  d: BodyKey;
  /** How the bodies travel from the key before to this one. */
  e: Ease;
  fx?: Fx;
  /** Who is drawn in front from this key on. */
  front?: 'a' | 'd';
  /** Weapon angle in the attacker's hands, in degrees. */
  w?: number;
}

export type MoveGroup = 'strike' | 'grapple' | 'behind' | 'ground' | 'hold' | 'running' | 'diving' | 'toprope' | 'weapon';
export const GROUP_LABEL: Record<MoveGroup, string> = {
  strike: 'Strikes',
  grapple: 'Grapples and slams',
  behind: 'From behind',
  ground: 'On a downed man',
  hold: 'Submission holds',
  running: 'Running',
  diving: 'Off the top rope',
  toprope: 'Against a man on the top rope',
  weapon: 'Weapons',
};

export interface MoveRules {
  /** What it uses up. */
  stamina: number;
  momentum: number;
  /** The opponent must be in one of these positions. */
  foe: Stance[];
  /** The opponent's health must be at or below this percentage. 100 means any. */
  foeHealthMax: number;
  /** Your own stamina must be at least this percentage. It is checked, not spent. */
  myStaminaMin: number;
  /** Damage multiplier. */
  power: number;
  /** Where it leaves the opponent. */
  leaves: Stance;
}

export interface MoveSpec {
  id: string;
  name: string;
  group: MoveGroup;
  rules: MoveRules;
  keys: MoveKey[];
}

export interface RingAnchors {
  nearRope: number;
  farRope: number;
  post: number;
  postY: number;
}

export interface BodyPose {
  p: (typeof POSE_NAMES)[number];
  x: number;
  y: number;
  r: number;
  f: 1 | -1;
  tuck?: boolean;
  /** This step's own loops. Without them a tucked man uses the ones for his pose. */
  cut?: Loop[];
}

/** A loop drawn round part of a pose, in the pixels of its sprite frame. */
export type Loop = Array<[x: number, y: number]>;

export interface MoveFrame {
  a: BodyPose;
  d: BodyPose;
  front: 'a' | 'd';
  w: number;
  /** Index of the key most recently passed. */
  index: number;
}

const EASES: Record<Ease, (t: number) => number> = {
  steady: (t) => t,
  speedup: (t) => t * t,
  slowdown: (t) => 1 - (1 - t) * (1 - t),
  smooth: (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2),
  snap: () => 0,
};

function place(b: BodyKey, ring: RingAnchors): [x: number, y: number] {
  if (b.at === 'post') return [ring.post + b.x, ring.postY + b.y];
  return [(b.at ? ring[b.at] : 0) + b.x, b.y];
}

function between(from: BodyKey, to: BodyKey, raw: number, ease: Ease, ms: number, ring: RingAnchors): BodyPose {
  const t = raw >= 1 ? 1 : EASES[ease](raw);
  const [x0, y0] = place(from, ring);
  const [x1, y1] = place(to, ring);
  let p = from.p;
  if (p === 'walk') p = (['walk_1', 'walk_2', 'walk_3', 'walk_4'] as const)[Math.floor(ms / 130) % 4];
  else if (p === 'run') p = (['run_1', 'run_2', 'run_3', 'run_4'] as const)[Math.floor(ms / 90) % 4];
  return {
    p,
    x: x0 + (x1 - x0) * t,
    y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * (to.arc ?? 0),
    r: from.r + (to.r - from.r) * t,
    f: from.f,
    ...(from.tuck && { tuck: true }),
    ...(from.cut && { cut: from.cut }),
  };
}

/** Both bodies at a moment of the move. A pose, facing or layer changes when its key is reached. */
export function sampleMove(keys: MoveKey[], ms: number, ring: RingAnchors): MoveFrame {
  let i = 0;
  while (i < keys.length - 1 && ms >= keys[i + 1].t) i++;
  const from = keys[i];
  const to = keys[i + 1] ?? from;
  const span = to.t - from.t;
  const raw = span > 0 ? Math.min(1, Math.max(0, (ms - from.t) / span)) : 0;
  let front: 'a' | 'd' = 'a';
  for (let k = 0; k <= i; k++) front = keys[k].front ?? front;
  const w0 = from.w ?? 0;
  return {
    a: between(from.a, to.a, raw, to.e, ms, ring),
    d: between(from.d, to.d, raw, to.e, ms, ring),
    front,
    w: w0 + ((to.w ?? w0) - w0) * EASES[to.e](raw),
    index: i,
  };
}

export function moveLength(keys: MoveKey[]): number {
  return keys.length ? keys[keys.length - 1].t : 0;
}

export function moveId(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}
