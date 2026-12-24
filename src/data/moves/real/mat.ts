/** Moves reworked from footage of the real thing: moves from behind, ground moves, holds and dives. */
import type { BodyKey, Ease, Fx, MoveKey, PoseName } from '../format';

type Extra = { at?: BodyKey['at']; arc?: number; tuck?: boolean };
type Body = readonly [p: PoseName, x: number, y?: number, r?: number, f?: 1 | -1, extra?: Extra];
type Opts = { e?: Ease; fx?: Fx; front?: 'a' | 'd' };
/** Time since the key before, the attacker, the opponent. */
type Step = readonly [ms: number, a: Body, d: Body, opts?: Opts];

const body = ([p, x, y = 0, r = 0, f = 1, extra]: Body): BodyKey => ({ p, x, y, r, f, ...extra });

function keys(steps: readonly Step[]): MoveKey[] {
  let t = 0;
  return steps.map(([ms, a, d, o = {}]) => {
    t += ms;
    return { t, a: body(a), d: body(d), e: o.e ?? 'smooth', ...(o.fx && { fx: o.fx }), ...(o.front && { front: o.front }) };
  });
}

const START = -1.25;
/** Walk in to `gap` body heights away. */
const walkIn = (gap: number, d: Body): Step[] => [
  [0, ['walk', START], d],
  [260, ['stand', -gap], d, { e: 'slowdown' }],
];

/** He is turned away from the attacker. */
const BACK: Body = ['backturned', 0, 0, 0, -1];
/** Flat on his back, head away from the attacker. */
const DOWN: Body = ['onback', 0];
/** Face down, head away from the attacker. */
const BELLY: Body = ['onbelly', 0, 0, 0, -1];

/* ---------- From behind ---------- */

/** The jolt of a man who is landed on: head and boots come up off the mat. */
const CRUSHED: Body = ['onback', 0, 0.04];

/** A clubbing forearm: both arms up, then hammered down between the shoulders. */
const forearmToBack = () => keys([
  ...walkIn(0.42, BACK),
  [200, ['armsup', -0.34, 0.02, -12], BACK, { e: 'slowdown' }],
  [90, ['swing', -0.22, 0, 14], ['backturned', 0.02, -0.02, 6, -1], { e: 'speedup', fx: 'hit' }],
  [50, ['swing', -0.2, 0, 20], ['backturned', 0.08, 0, 22, -1], { e: 'speedup' }],
  [200, ['swing', -0.2, 0, 18], ['backturned', 0.14, 0, 14, -1], { e: 'slowdown' }],
  [220, ['stand', -0.45], ['backturned', 0.1, -0.04, 8, -1]],
  [230, ['stand', -0.55], ['stand', 0]],
]);

/**
 * Dragon suplex: full nelson from behind, lifted against the chest, arched over into a bridge. He lands
 * on his shoulders with his legs in the air and is held there.
 */
const dragon = (hang: number, high: number, hold: number) => keys([
  ...walkIn(0.34, BACK),
  [170, ['grip', -0.2, 0, 4], ['stand', 0, 0, 0, -1], { e: 'slowdown', fx: 'hit', front: 'd' }],
  // the arms come up under his armpits and lock behind his neck
  [190, ['grip', -0.17, 0, 8], ['reach', 0, 0, 14, -1], { e: 'smooth' }],
  [200, ['grip', -0.2, 0, -14], ['hurt', -0.1, 0.24, -30, -1], { e: 'slowdown' }],
  [hang, ['grip', -0.3, 0.02, -32], ['hurt', -0.3, high, -78, -1], { e: 'steady', fx: 'crowd' }],
  [1, ['grip', -0.3, 0.02, -32], ['upsidedown', -0.42, high, 80, -1]],
  [110, ['bridge', -0.4, 0.04], ['upsidedown', -0.78, high * 0.7, 30, -1], { e: 'steady' }],
  [100, ['bridge', -0.42], ['upsidedown', -0.86, -0.04, -22, -1], { e: 'speedup', fx: 'slam', front: 'a' }],
  [90, ['bridge', -0.42, 0.03], ['upsidedown', -0.86, 0.04, -30, -1], { e: 'slowdown' }],
  [100, ['bridge', -0.42], ['upsidedown', -0.86, -0.02, -28, -1], { e: 'speedup' }],
  [hold, ['bridge', -0.42], ['upsidedown', -0.86, -0.02, -28, -1], { fx: 'crowd' }],
  [220, ['bridge', -0.42], ['onback', -1.1, 0, 0, -1], { e: 'speedup' }],
]);

/** Backdrop driver: head under his arm, waist held, hoisted up and dropped straight back on his neck. */
const backdrop = () => keys([
  ...walkIn(0.34, BACK),
  [190, ['kneel', -0.18, 0, 14], ['stand', 0, 0, 0, -1], { e: 'slowdown', front: 'd' }],
  [220, ['grip', -0.16, 0, 6], ['hurt', -0.06, 0.22, -20, -1], { e: 'slowdown', fx: 'hit' }],
  [200, ['grip', -0.2, 0.02, -12], ['hurt', -0.18, 0.4, -56, -1], { e: 'slowdown' }],
  [160, ['grip', -0.26, 0.02, -22], ['hurt', -0.3, 0.46, -88, -1], { e: 'slowdown', fx: 'crowd' }],
  [1, ['grip', -0.26, 0.02, -22], ['upsidedown', -0.36, 0.46, 82, -1]],
  [110, ['grip', -0.4, 0, -52], ['upsidedown', -0.72, 0.4, 36, -1], { e: 'speedup' }],
  [110, ['onback', -0.5], ['upsidedown', -1.02, -0.02, -16, -1], { e: 'speedup', fx: 'slam', front: 'a' }],
  [110, ['onback', -0.5, 0.06], ['upsidedown', -1.04, 0.06, -34, -1], { e: 'slowdown' }],
  [140, ['onback', -0.5], ['onback', -1.2, 0.04, 0, -1], { e: 'speedup' }],
  [360, ['onback', -0.5], ['onback', -1.2, 0, 0, -1]],
]);

/** School boy: down on one knee behind him, a leg hooked, pulled back and over onto his shoulders. */
const rollUp = () => keys([
  ...walkIn(0.34, BACK),
  [150, ['kneel', -0.3], ['stand', 0, 0, 0, -1], { e: 'slowdown', front: 'd' }],
  [130, ['kneel', -0.22, 0, 14], ['hurt', 0, 0.02, -14, -1], { fx: 'hit' }],
  [170, ['kneel', -0.34, 0, -20], ['hurt', -0.14, 0.14, -68, -1], { e: 'speedup' }],
  [1, ['kneel', -0.34, 0, -20], ['upsidedown', -0.2, 0.14, 90, -1]],
  [160, ['reach', 0.34, 0, -10, -1], ['upsidedown', -0.22, -0.02, 14, -1], { e: 'speedup', fx: 'slam' }],
  [170, ['onbelly', 0.14, 0.34, 16, -1], ['upsidedown', -0.22, -0.02, -24, -1], { e: 'speedup', front: 'a' }],
  [90, ['onbelly', 0.14, 0.38, 14, -1], ['upsidedown', -0.22, 0, -16, -1], { e: 'slowdown', fx: 'crowd' }],
  [110, ['onbelly', 0.12, 0.32, 18, -1], ['upsidedown', -0.22, -0.02, -26, -1], { e: 'speedup' }],
  [420, ['onbelly', 0.12, 0.32, 18, -1], ['upsidedown', -0.22, -0.02, -26, -1]],
]);

/* ---------- On a downed man ---------- */

/** The knee comes up high and the boot is driven straight down into him. */
const stomp = () => keys([
  ...walkIn(0.4, DOWN),
  [200, ['kick', -0.42, 0.02, -14], DOWN, { e: 'slowdown' }],
  [80, ['kick', -0.32, -0.08, 36], ['onback', 0, 0.05, -5], { e: 'speedup', fx: 'hit' }],
  [70, ['kick', -0.32, -0.08, 34], DOWN, { e: 'speedup' }],
  [190, ['kick', -0.42, 0.02, -16], DOWN, { e: 'slowdown' }],
  [80, ['kick', -0.32, -0.08, 38], ['onback', 0, 0.07, -7], { e: 'speedup', fx: 'hit' }],
  [80, ['kick', -0.32, -0.08, 34], DOWN, { e: 'speedup' }],
  [220, ['stand', -0.45], DOWN],
]);

/** Arm raised, a small hop, then he falls across the chest behind the point of the elbow. */
const elbowDrop = () => keys([
  ...walkIn(0.4, DOWN),
  [200, ['armsup', -0.3, 0, -8], DOWN, { e: 'slowdown', fx: 'crowd' }],
  [170, ['armsup', -0.18, 0.4, 4], DOWN, { e: 'slowdown' }],
  [1, ['headlock', -0.18, 0.4, 14], DOWN, { front: 'a' }],
  [130, ['headlock', 0.02, -0.02, 74], CRUSHED, { e: 'speedup', fx: 'slam' }],
  [90, ['headlock', 0.02, 0.05, 70], ['onback', 0, 0.04], { e: 'slowdown' }],
  [110, ['headlock', 0.02, -0.02, 76], DOWN, { e: 'speedup' }],
  [260, ['headlock', 0.02, -0.02, 76], DOWN],
  [240, ['kneel', -0.3], DOWN],
]);

/** Jumps with both legs out and lands sitting, the leg coming down across his throat. */
const legDrop = () => keys([
  ...walkIn(0.5, DOWN),
  [150, ['kneel', -0.34], DOWN, { e: 'slowdown' }],
  [120, ['armsup', -0.14, 0.46, -6], DOWN, { e: 'slowdown', fx: 'whoosh' }],
  [1, ['sit', -0.04, 0.6, -26], DOWN, { front: 'a' }],
  [90, ['sit', 0.04, 0.68, -30], DOWN, { e: 'slowdown' }],
  [160, ['sit', 0.08, 0.04, 6], CRUSHED, { e: 'speedup', fx: 'slam' }],
  [90, ['sit', 0.08, 0.13, 0], ['onback', 0, 0.05], { e: 'slowdown' }],
  [110, ['sit', 0.08, 0.04, 0], DOWN, { e: 'speedup' }],
  [280, ['sit', 0.08, 0.04], DOWN],
  [220, ['kneel', -0.3], DOWN],
]);

/** Fist cocked high, a hop, and down onto his forehead knuckles first. */
const fistDrop = () => keys([
  ...walkIn(0.36, DOWN),
  [210, ['windup', -0.24, 0, -12], DOWN, { e: 'slowdown', fx: 'crowd' }],
  [170, ['punch', -0.02, 0.5, 20], DOWN, { e: 'slowdown', front: 'a' }],
  [120, ['punch', 0.08, 0.02, 58], ['onback', 0, 0.04], { e: 'speedup', fx: 'hit' }],
  [110, ['punch', 0.06, 0.07, 52], DOWN, { e: 'slowdown' }],
  [200, ['kneel', 0.1, 0, 10], DOWN],
  [220, ['kneel', 0.02], DOWN],
]);

/* ---------- Holds ---------- */

/** Three wrenches between a slack and a strained position, each pull held a moment. */
const wrench = (a: Body, aPull: Body, d: Body, dPull: Body): Step[] => [
  [200, aPull, dPull, { e: 'speedup', fx: 'hit' }],
  [200, aPull, dPull],
  [200, a, d],
  [200, aPull, dPull, { e: 'speedup', fx: 'hit' }],
  [200, aPull, dPull],
  [200, a, d],
  [200, aPull, dPull, { e: 'speedup', fx: 'crowd' }],
  [220, aPull, dPull],
];

/** Takes hold of him where he lies and rolls him onto his front. */
const turnOver = (): Step[] => [
  ...walkIn(0.42, DOWN),
  [170, ['reach', -0.36], DOWN],
  [200, ['reach', -0.3], BELLY, { fx: 'hit', front: 'a' }],
];

/** His far leg goes the other side of the man he sits on. */
const STRADDLE = { tuck: true };

/** Sat on the small of his back, hands locked under the chin, leaning back. */
const camelClutch = () => keys([
  ...turnOver(),
  [170, ['kneel', 0.04, 0.14], BELLY],
  [180, ['sitpull', 0.34, 0.05, 6, 1, STRADDLE], ['bellypulled', 0, 0, 0, -1], { e: 'slowdown' }],
  ...wrench(
    ['sitpull', 0.34, 0.05, 2, 1, STRADDLE],
    ['sitpull', 0.27, 0.08, -14, 1, STRADDLE],
    ['bellypulled', 0, 0, 0, -1],
    ['bellypulled', -0.03, 0.04, -9, -1]
  ),
]);

/**
 * Boston crab: legs gathered under his arms, stepped over so he faces the feet, then sat down on the back
 * with the legs pulled up. `bend` is how far the legs are folded back.
 */
const crab = (bend: number) => keys([
  ...walkIn(0.62, DOWN),
  [180, ['reach', -0.66], DOWN, { front: 'a' }],
  [200, ['grip', -0.42, 0, -8], ['folded', -0.04, 0.02, -20], { fx: 'hit' }],
  [170, ['headlock', 0.02, 0.26, 0, -1], ['upsidedown', 0, 0.04, -36], { e: 'slowdown' }],
  ...wrench(
    ['headlock', 0.06, 0.08, 4, -1],
    ['headlock', 0.14, 0.11, 16, -1],
    ['upsidedown', 0, 0.02, -bend],
    ['upsidedown', 0.03, 0.02, -bend - 10]
  ),
]);

/** Cross armbreaker: the arm trapped between his legs, then he lies back with the legs over the chest. */
const armbar = () => keys([
  ...walkIn(0.42, DOWN),
  [200, ['grip', 0.1, 0, 14], DOWN, { fx: 'hit', front: 'a' }],
  [220, ['sitpull', 0.5, 0.06, -6, -1], DOWN, { e: 'slowdown' }],
  [160, ['sitpull', 0.6, -0.06, 26, -1], DOWN, { e: 'speedup', fx: 'slam' }],
  ...wrench(
    ['sitpull', 0.6, -0.06, 28, -1],
    ['sitpull', 0.68, -0.12, 48, -1],
    DOWN,
    ['onback', 0, 0.03, -4]
  ),
]);

/** Ankle lock: standing over a face-down man, his foot held to the chest and twisted. */
const ankleLock = () => keys([
  ...walkIn(0.7, DOWN),
  [180, ['reach', -0.82], DOWN, { front: 'a' }],
  [220, ['reach', -0.62], BELLY, { fx: 'hit' }],
  [220, ['grip', -0.76, 0, -6], ['onbelly', 0, 0.07, 38, -1], { e: 'slowdown' }],
  ...wrench(
    ['grip', -0.76, 0, -4],
    ['grip', -0.78, 0, -16],
    ['onbelly', 0, 0.07, 36, -1],
    ['onbelly', -0.03, 0.1, 44, -1]
  ),
]);

/** Figure four: a leg taken, a spin through it, then down on his own back with the legs knotted. */
const figureFour = () => keys([
  ...walkIn(0.8, DOWN),
  [180, ['reach', -0.72], DOWN, { fx: 'hit', front: 'a' }],
  [150, ['grip', -0.62, 0, 0, -1], ['onback', 0, 0, 8]],
  [150, ['grip', -0.56], ['onback', 0, 0, 14]],
  [200, ['sit', -0.66, 0, 0], ['onback', 0, 0.02, 10], { e: 'speedup', fx: 'slam' }],
  ...wrench(
    ['sit', -0.66, 0, 6],
    ['sit', -0.7, 0.04, -22],
    ['onback', 0, 0.02, 8],
    ['onback', 0.02, 0.07, 20]
  ),
]);

/** Crossface: stretched along his back, hands locked across the face and wrenched up and back. */
const crossface = () => keys([
  ...turnOver(),
  [180, ['kneel', -0.14, 0.14, 10], BELLY],
  [200, ['onbelly', -0.06, 0.2, -12], ['bellypulled', 0, 0, 0, -1], { e: 'slowdown' }],
  ...wrench(
    ['onbelly', -0.08, 0.2, -12],
    ['onbelly', -0.16, 0.24, -28],
    ['bellypulled', 0, 0, 0, -1],
    ['bellypulled', -0.04, 0.05, -11, -1]
  ),
]);

/** Sleeper: the arm round his neck from behind, dragged down to sit while it is squeezed. */
const sleeper = () => keys([
  ...walkIn(0.32, BACK),
  [200, ['headlock', -0.3, 0.06, 6], ['hurt', -0.02, 0, -10, -1], { fx: 'hit', front: 'a' }],
  [200, ['headlock', -0.36, 0.03, -8], ['hurt', -0.08, 0, -18, -1]],
  [260, ['headlock', -0.43, 0, 0], ['sit', 0, 0, 0, -1], { e: 'speedup', fx: 'slam' }],
  ...wrench(
    ['headlock', -0.43, 0, 4],
    ['headlock', -0.49, 0, -12],
    ['sit', 0, 0, 0, -1],
    ['sit', -0.06, 0, -10, -1]
  ),
]);

/** Rear naked choke taken to the mat, his legs wrapped round the waist. */
const chokeOnTheMat = () => keys([
  ...walkIn(0.32, BACK),
  [200, ['headlock', -0.2, 0.06, 6], ['hurt', -0.02, 0, -10, -1], { fx: 'hit', front: 'a' }],
  [200, ['headlock', -0.26, 0, -18], ['hurt', -0.1, 0, -30, -1]],
  [260, ['sitpull', -0.24, 0, 4], ['sit', 0, 0, 0, -1], { e: 'speedup', fx: 'slam' }],
  ...wrench(
    ['sitpull', -0.24, 0, 4],
    ['sitpull', -0.3, 0, -20],
    ['sit', 0, 0, 0, -1],
    ['sit', -0.07, 0.02, -18, -1]
  ),
]);

/* ---------- Off the top rope. A dive starts on the post. ---------- */

const onPost = (p: PoseName, y = 0, r = 0, f: 1 | -1 = 1, x = 0): Body => [p, x, y, r, f, { at: 'post' }];
const perch = (d: Body): Step[] => [
  [0, onPost('kneel'), d],
  [260, onPost('armsup'), d, { e: 'slowdown', fx: 'crowd' }],
  [260, onPost('armsup', 0.02), d],
  [130, onPost('kneel', 0, 8, 1, 0.02), d, { e: 'speedup' }],
];
/** He is crushed, bounces, and the attacker is left lying across him. */
const cover = (x: number, f: 1 | -1 = 1): Step[] => [
  [90, ['onbelly', x, 0.3, -6 * f, f], ['onback', 0, 0.06], { e: 'slowdown' }],
  [110, ['onbelly', x, 0.11, 0, f], DOWN, { e: 'speedup' }],
  [330, ['onbelly', x, 0.11, 0, f], DOWN],
];

/** Out and flat, the whole front of the body coming down on him. */
const splash = () => keys([
  ...perch(DOWN),
  [200, ['armsup', -1.2, 1.2, 30], DOWN, { e: 'slowdown', fx: 'whoosh' }],
  [130, ['onbelly', -0.8, 1.3, -10], DOWN, { e: 'slowdown' }],
  [130, ['onbelly', -0.4, 1.05, 0], DOWN, { e: 'steady' }],
  [200, ['onbelly', 0.05, 0.08, 6], CRUSHED, { e: 'speedup', fx: 'slam' }],
  ...cover(0.05),
]);

/**
 * Frog splash: a high leap, knees drawn up to the chest, then flung open just before landing. `high` is
 * the top of the leap.
 */
const frog = (high: number) => keys([
  ...perch(DOWN),
  [200, ['armsup', -1.25, high * 0.85, 30], DOWN, { e: 'slowdown', fx: 'whoosh' }],
  [130, ['kneel', -0.95, high, 70], DOWN, { e: 'slowdown' }],
  [130, ['kneel', -0.7, high, 96], DOWN, { e: 'steady' }],
  [1, ['onbelly', -0.7, high, 14], DOWN],
  [110, ['onbelly', -0.36, high * 0.82, -8], DOWN, { e: 'steady' }],
  [200, ['onbelly', 0.05, 0.08, 8], CRUSHED, { e: 'speedup', fx: 'slam' }],
  ...cover(0.05),
]);

/**
 * Moonsault: back to the ring, a backflip off the top, landing chest down with his head towards the
 * post. r counts the turn of the flip; each pose is turned by what is left over from its own angle.
 */
const moonsault = () => keys([
  [0, onPost('kneel', 0, 0, -1), DOWN],
  [260, onPost('armsup', 0, 0, -1), DOWN, { e: 'slowdown', fx: 'crowd' }],
  [260, onPost('kneel', 0, -6, -1), DOWN],
  [140, ['armsup', -1.25, 1.15, 45, -1], DOWN, { e: 'slowdown', fx: 'whoosh' }],
  [130, ['hurt', -1.05, 1.4, 110, -1], DOWN, { e: 'steady' }],
  [1, ['upsidedown', -1.05, 1.4, -70], DOWN],
  [140, ['upsidedown', -0.7, 1.35, 10], DOWN, { e: 'steady', front: 'a' }],
  [1, ['onbelly', -0.7, 1.35, -80, -1], DOWN],
  [110, ['onbelly', -0.36, 1.05, -40, -1], DOWN, { e: 'steady' }],
  [170, ['onbelly', 0.05, 0.08, -4, -1], CRUSHED, { e: 'speedup', fx: 'slam' }],
  ...cover(0.05, -1),
]);

/** Macho Man's: both arms up, a long high leap, then down behind the point of one elbow. */
const divingElbow = () => keys([
  ...perch(DOWN),
  [230, ['armsup', -1.15, 1.35, 8], DOWN, { e: 'slowdown', fx: 'whoosh' }],
  [170, ['armsup', -0.7, 1.45, 24], DOWN, { e: 'steady' }],
  [1, ['headlock', -0.7, 1.45, 30], DOWN, { front: 'a' }],
  [220, ['headlock', 0.02, -0.02, 76], CRUSHED, { e: 'speedup', fx: 'slam' }],
  [90, ['headlock', 0.02, 0.12, 68], ['onback', 0, 0.06], { e: 'slowdown' }],
  [110, ['headlock', 0.02, -0.02, 76], DOWN, { e: 'speedup' }],
  [330, ['headlock', 0.02, -0.02, 76], DOWN],
]);

/** A lying pose in mid-air, placed by the middle of the body. */
const airborne = (p: PoseName, cx: number, cy: number, r = 0): Body => {
  const rad = (r * Math.PI) / 180;
  return [p, cx + 0.4 * Math.sin(rad), cy - 0.5 + 0.4 * Math.cos(rad), r];
};

/** Knees drawn up in flight, both boots shot out into the chest, then he twists and lands on his front. */
const missileDropkick = () => keys([
  ...perch(['stand', 0]),
  [180, ['sit', -1.25, 1.1, -10], ['stand', 0], { e: 'slowdown', fx: 'whoosh' }],
  [120, airborne('onback', -0.95, 1.15, -6), ['stand', 0], { e: 'steady' }],
  [110, airborne('onback', -0.6, 0.72, 4), ['hurt', 0.05, 0, 14], { e: 'steady', fx: 'hit' }],
  [100, airborne('onback', -0.62, 0.58, -6), ['hurt', 0.34, 0.05, 36], { e: 'slowdown' }],
  [1, airborne('onback', -0.62, 0.58, -6), airborne('onback', 0.38, 0.5, -54)],
  [150, ['onbelly', -0.7, 0.04], ['onback', 0.76], { e: 'speedup', fx: 'slam' }],
  [340, ['onbelly', -0.7], ['onback', 0.76]],
]);

/** Leaps spread wide, turns flat across his chest and takes him over with it. */
const divingCrossbody = () => keys([
  ...perch(['stand', 0]),
  [180, ['armsup', -1.2, 0.95, 36], ['stand', 0], { e: 'slowdown', fx: 'whoosh' }],
  [130, ['onbelly', -0.95, 0.95, -14], ['stand', 0], { e: 'steady' }],
  [130, ['onbelly', -0.3, 0.6, 0], ['stand', 0], { e: 'steady' }],
  [80, ['onbelly', -0.1, 0.5, 4], ['hurt', 0.1, 0, 18], { e: 'steady', fx: 'hit', front: 'a' }],
  [100, ['onbelly', 0.1, 0.4, 8], ['hurt', 0.28, 0.03, 40], { e: 'steady' }],
  [1, ['onbelly', 0.1, 0.4, 8], airborne('onback', 0.3, 0.48, -54)],
  [130, ['onbelly', 0.48, 0.14], ['onback', 0.54], { e: 'speedup', fx: 'slam' }],
  [90, ['onbelly', 0.52, 0.24, -6], ['onback', 0.54, 0.05], { e: 'slowdown' }],
  [90, ['onbelly', 0.55, 0.12], ['onback', 0.54], { e: 'speedup' }],
  [300, ['onbelly', 0.55, 0.12], ['onback', 0.54]],
]);

export const REAL_MAT: Record<string, MoveKey[]> = {
  forearm_to_the_back: forearmToBack(),
  storm_dragon_suplex: dragon(260, 0.42, 260),
  hyper_dragon: dragon(420, 0.6, 360),
  backdrop_driver: backdrop(),
  roll_up: rollUp(),

  stomp: stomp(),
  elbow_drop: elbowDrop(),
  leg_drop: legDrop(),
  fist_drop: fistDrop(),

  camel_clutch: camelClutch(),
  ironjaw_boston_crab: crab(46),
  iron_vise_crab: crab(56),
  anchor_armbar: armbar(),
  keystone_ankle_lock: ankleLock(),
  grindstone_leglock: figureFour(),
  undertow_crossface: crossface(),
  vortex_clutch: crossface(),
  midnight_sleeper: sleeper(),
  eclipse_lock: chokeOnTheMat(),

  diving_elbow_drop: divingElbow(),
  top_rope_splash: splash(),
  moonsault: moonsault(),
  frog_splash: frog(1.3),
  starfall_splash: frog(1.5),
  missile_dropkick: missileDropkick(),
  diving_crossbody: divingCrossbody(),
};
