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
  'ver_a1', 'ver_a2', 'ver_a3', 'ver_a4', 'ver_d1', 'ver_d2', 'ver_d3', 'ver_d4',
] as const;
/** 'walk' and 'run' are not painted poses: they flip between the two steps. */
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

/**
 * A limb cut out of a pose and moved on its own, turning about its joint. The loop, joint and shift are in
 * the pixels of the pose's sprite frame, and everything is as painted, so it mirrors with the man.
 */
export interface Piece {
  loop: Loop;
  joint: [x: number, y: number];
  r: number;
  x: number;
  y: number;
  /** Over his own body, behind his own body, or behind the other man too. */
  layer: 'front' | 'back' | 'under';
}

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
  /** Limbs bent away from how the pose was painted. */
  pieces?: Piece[];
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
  pieces?: Piece[];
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

/** Names a piece by what is cut, so the same limb is known from one step to the next. */
export const pieceId = (piece: Piece): string => JSON.stringify([piece.loop, piece.joint]);

/** A limb swings between two steps. A step without the piece has it as painted. */
function swing(from: Piece[] = [], to: Piece[] = [], t: number): Piece[] {
  const [before, after] = [new Map(from.map((p) => [pieceId(p), p])), new Map(to.map((p) => [pieceId(p), p]))];
  return [...new Set([...before.keys(), ...after.keys()])].map((id) => {
    const a = before.get(id) ?? { ...after.get(id)!, r: 0, x: 0, y: 0 };
    const b = after.get(id) ?? { ...a, r: 0, x: 0, y: 0 };
    return { ...a, r: a.r + (b.r - a.r) * t, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
}

function between(from: BodyKey, to: BodyKey, raw: number, ease: Ease, ms: number, ring: RingAnchors): BodyPose {
  const t = raw >= 1 ? 1 : EASES[ease](raw);
  const [x0, y0] = place(from, ring);
  const [x1, y1] = place(to, ring);
  let p = from.p;
  if (p === 'walk' || p === 'run') p = Math.floor(ms / (p === 'run' ? 80 : 130)) % 2 ? 'step1' : 'step2';
  // loops drawn on one picture mean nothing on another, so a change of pose does not swing
  const pieces = from.p === to.p ? swing(from.pieces, to.pieces, t) : (from.pieces ?? []);
  return {
    p,
    x: x0 + (x1 - x0) * t,
    y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * (to.arc ?? 0),
    r: from.r + (to.r - from.r) * t,
    f: from.f,
    ...(from.tuck && { tuck: true }),
    ...(from.cut && { cut: from.cut }),
    ...(pieces.length && { pieces }),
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
