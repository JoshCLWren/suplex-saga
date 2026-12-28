import type { BodyKey, Ease, Fx, MoveGroup, MoveKey, MoveRules, MoveSpec, PoseName, Stance } from './format';
import { moveId } from './format';

/**
 * The starting version of every move. Changes made in the move editor live in edits.json and win over
 * these. A builder below is shared by moves of one family; each move still gets its own copy of the keys.
 */

type Extra = { at?: BodyKey['at']; arc?: number };
type Body = readonly [p: PoseName, x: number, y?: number, r?: number, f?: 1 | -1, extra?: Extra];
type Opts = { e?: Ease; fx?: Fx; front?: 'a' | 'd'; w?: number };
/** Time since the key before, the attacker, the opponent. */
type Step = readonly [ms: number, a: Body, d: Body, opts?: Opts];

const body = ([p, x, y = 0, r = 0, f = 1, extra]: Body): BodyKey => ({ p, x, y, r, f, ...extra });

/** How long a struck man stands there before he reels. Without it he seems to dodge into the blow. */
const FLINCH_MS = 45;
/** The blow lands on a man who is still standing; the reeling pose follows a beat later. */
const flinch = (steps: readonly Step[]): Step[] =>
  steps.flatMap((step): Step[] => {
    const [ms, a, d, o] = step;
    if (o?.fx !== 'hit' || d[0] !== 'hurt') return [step];
    const [, x, y = 0, r = 0, f = 1, extra] = d;
    return [[ms, a, ['stand', x / 2, y / 2, r / 4, f, extra], o], [FLINCH_MS, a, d, { e: 'speedup', w: o.w }]];
  });

/** How far a lying body sits below the middle of its cell, which is the point a pose turns about. */
const LYING_DROP = 0.4;
/** A lying pose in mid-air, placed by the middle of the body: `cx` along the mat, `cy` above it. */
const airborne = (p: PoseName, cx: number, cy: number, r = 0, f: 1 | -1 = 1): Body => {
  const rad = (r * Math.PI) / 180;
  return [p, cx + LYING_DROP * Math.sin(rad), cy - 0.5 + LYING_DROP * Math.cos(rad), r, f];
};

function keys(steps: readonly Step[]): MoveKey[] {
  let t = 0;
  return flinch(steps).map(([ms, a, d, o = {}]) => {
    t += ms;
    return { t, a: body(a), d: body(d), e: o.e ?? 'smooth', ...(o.fx && { fx: o.fx }), ...(o.front && { front: o.front }), ...(o.w !== undefined && { w: o.w }) };
  });
}

const START = -1.25;
const FOE: Body = ['stand', 0];
const LAID: Body = ['onback', 0.62];

/** Walk in to `gap` body heights away. */
const walkIn = (gap: number, d: Body = FOE): Step[] => [
  [0, ['walk', START], d],
  [260, ['stand', -gap], d, { e: 'slowdown' }],
];
const runUp = (d: Body = FOE): Step[] => [
  [0, ['run', START, 0, 0, -1], d],
  [330, ['hurt', 0, 0, -8, -1, { at: 'nearRope' }], d, { e: 'steady', fx: 'rope' }],
  [110, ['run', 0.05, 0, 0, 1, { at: 'nearRope' }], d, { e: 'slowdown' }],
];
/** Tips over backwards and lands flat. The painted lying pose takes over halfway, at the same angle. */
const topple = (a1: Body, a2: Body, x: number): Step[] => [
  [100, a1, ['hurt', x * 0.45, 0.05, 36], { e: 'slowdown' }],
  [1, a1, airborne('onback', x * 0.5, 0.5, -54)],
  [140, a2, ['onback', x], { e: 'speedup', fx: 'slam' }],
];
/** Knocked off his feet, head away from the attacker. */
const fall = (a1: Body, a2: Body, x = 0.62): Step[] => [
  ...topple(a1, a2, x),
  [80, a2, ['onback', x, 0.05], { e: 'slowdown' }],
  [80, a2, ['onback', x], { e: 'speedup' }],
  [260, a2, ['onback', x]],
];
/** Rocked by a shot but still on his feet. */
const stagger = (a: Body, x = 0.16): Step[] => [
  [130, a, ['hurt', x, 0, 12], { e: 'slowdown' }],
  [150, ['stand', a[1]], ['hurt', x, 0, 8]],
  [170, ['stand', a[1]], ['stand', 0.04]],
];

const jabs = () => keys([
  ...walkIn(0.62),
  [90, ['punch', -0.46, 0, -8], ['hurt', 0.03, 0, 5], { e: 'speedup', fx: 'hit' }],
  [110, ['stand', -0.6], ['stand', 0.04]],
  [90, ['punch', -0.42, 0, -8], ['hurt', 0.07, 0, 7], { e: 'speedup', fx: 'hit' }],
  [120, ['windup', -0.62, 0, -8], ['hurt', 0.08, 0, 4]],
  [90, ['punch', -0.36, 0, -14], ['hurt', 0.12, 0, 14], { e: 'speedup', fx: 'hit' }],
  ...stagger(['punch', -0.36, 0, -10], 0.2),
]);
const chop = () => keys([
  ...walkIn(0.52),
  [200, ['windup', -0.6, 0, -10], FOE, { e: 'slowdown' }],
  [90, ['clothesline', -0.38, 0, 4], ['hurt', 0.05, 0, 10], { e: 'speedup', fx: 'hit' }],
  [150, ['clothesline', -0.36, 0, 8], ['hurt', 0.12, 0, 16], { e: 'slowdown' }],
  ...stagger(['stand', -0.5], 0.18),
]);
const forearm = (wind: number) => keys([
  ...walkIn(0.5),
  [170, ['windup', -0.6, 0, -wind], FOE, { e: 'slowdown' }],
  [80, ['swing', -0.34, 0, -6], ['hurt', 0.04, 0, 12], { e: 'speedup', fx: 'hit' }],
  [140, ['swing', -0.3, 0, 4], ['hurt', 0.14, 0, 18], { e: 'slowdown' }],
  ...stagger(['stand', -0.5], 0.2),
]);
const headbutt = () => keys([
  ...walkIn(0.36),
  [160, ['grip', -0.32], ['stand', 0]],
  [210, ['grip', -0.36, 0, -20], ['stand', -0.02, 0, -4], { e: 'slowdown' }],
  [80, ['grip', -0.24, 0, 16], ['hurt', 0.04, 0, 8], { e: 'speedup', fx: 'hit' }],
  [120, ['grip', -0.26, 0, 10], ['hurt', 0.14, 0, 18], { e: 'slowdown' }],
  ...stagger(['stand', -0.5], 0.2),
]);
const uppercut = () => keys([
  ...walkIn(0.44),
  [190, ['kneel', -0.4, 0, 6], FOE, { e: 'slowdown' }],
  [90, ['punch', -0.36, 0.06, -34], ['hurt', 0.02, 0.05, 14], { e: 'speedup', fx: 'hit' }],
  [150, ['punch', -0.36, 0.12, -40], ['hurt', 0.1, 0.14, 24], { e: 'slowdown' }],
  [130, ['stand', -0.4], ['hurt', 0.16, 0, 14], { e: 'speedup' }],
  ...stagger(['stand', -0.5], 0.2),
]);
const haymaker = () => keys([
  ...walkIn(0.7),
  [320, ['windup', -0.86, 0, -16], FOE, { e: 'slowdown' }],
  [90, ['punch', -0.42, 0, 2], ['hurt', 0.06, 0, 16], { e: 'speedup', fx: 'hit' }],
  ...fall(['punch', -0.34, 0, 12], ['stand', -0.4]),
]);
const spinFist = () => keys([
  ...walkIn(0.62),
  [100, ['backturned', -0.6], FOE],
  [90, ['stand', -0.56, 0, 0, -1], FOE],
  [90, ['clothesline', -0.38, 0, -4], ['hurt', 0.06, 0, 12], { e: 'speedup', fx: 'hit' }],
  ...stagger(['clothesline', -0.42, 0, 4], 0.22),
]);
/** A standing kick. `lift` tips him back so the foot reaches higher. */
const kick = (lift: number, drops: boolean) => keys([
  ...walkIn(0.66),
  [150, ['kneel', -0.62, 0.04, -6], FOE, { e: 'slowdown' }],
  [90, ['kick', -0.42, 0, -lift], ['hurt', 0.05, 0, 12], { e: 'speedup', fx: 'hit' }],
  [120, ['kick', -0.41, 0, -lift], ['hurt', 0.12, 0, 22], { e: 'slowdown' }],
  ...(drops ? fall(['stand', -0.5], ['stand', -0.52]) : stagger(['stand', -0.5], 0.2)),
]);
const enzuigiri = () => keys([
  ...walkIn(0.6),
  [130, ['kneel', -0.6], FOE],
  [170, ['kick', -0.36, 0.3, -14], ['hurt', 0.04, 0, 10], { e: 'slowdown', fx: 'hit' }],
  [200, ['kick', -0.5, 0.1, -50], ['hurt', 0.1, 0, -12], { e: 'speedup' }],
  [1, airborne('onback', -0.85, 0.3, 30), ['reach', 0.08, 0, -16]],
  [220, ['onback', -0.95], ['onbelly', 0.05, 0], { e: 'speedup', fx: 'slam' }],
  [280, ['kneel', -0.9], ['onbelly', 0.05, 0]],
]);
/** Flat in the air with both boots together, then down on his own back. */
const dropkickHit = (from: number): Step[] => [
  [90, airborne('onback', -0.86, 0.5, 14), ['stand', 0], { e: 'slowdown' }],
  [90, airborne('onback', -0.62, 0.66, -4), ['hurt', 0.06, 0, 14], { e: 'speedup', fx: 'hit' }],
  [100, airborne('onback', -0.68, 0.5, 4), ['hurt', 0.3, 0.05, 36], { e: 'slowdown' }],
  [1, airborne('onback', -0.68, 0.5, 4), airborne('onback', 0.34, 0.5, -54)],
  [150, ['onback', from], ['onback', 0.72], { e: 'speedup', fx: 'slam' }],
  [280, ['onback', from], ['onback', 0.72]],
  [200, ['kneel', from - 0.05], ['onback', 0.72]],
];
const dropkick = () => keys([...walkIn(0.8), [90, ['kneel', -0.72], FOE], ...dropkickHit(-0.7)]);
const lowBlow = () => keys([
  ...walkIn(0.46),
  [170, ['kneel', -0.44], FOE],
  [90, ['kneel', -0.32, 0.05, 8], FOE, { e: 'speedup', fx: 'hit' }],
  [260, ['kneel', -0.4], ['reach', 0.04, 0, -8]],
  [200, ['stand', -0.6], ['kneel', 0.04]],
  [260, ['stand', -0.62], ['onbelly', 0, 0], { fx: 'slam' }],
]);

/* ---------- Slams. The lock-up, then the lift, then the drop. ---------- */
const lockUp = (gap = 0.32): Step[] => [
  ...walkIn(0.5),
  [140, ['reach', -0.42], ['reach', 0.02], { fx: 'hit' }],
  [180, ['grip', -gap], ['grip', 0.03, 0], { e: 'slowdown' }],
];
const dust = (a: Body, x: number, f: 1 | -1 = 1): Step[] => [
  [80, a, ['onback', x, 0.06, 0, f], { e: 'slowdown' }],
  [90, a, ['onback', x, 0, 0, f], { e: 'speedup' }],
  [260, a, ['onback', x, 0, 0, f]],
];
/** Over the attacker's head and down behind him. */
const suplex = (hang: number, bridge: boolean) => keys([
  ...lockUp(),
  [150, ['grip', -0.34, 0, -6], ['folded', -0.1, 0.36, -30], { e: 'slowdown', front: 'd' }],
  [1, ['grip', -0.34, 0, -6], ['upsidedown', -0.2, 0.5, 58]],
  [210, ['armsup', -0.36, 0, -8], ['upsidedown', -0.36, 0.8, 0], { e: 'slowdown' }],
  [hang, ['armsup', -0.36, 0, -10], ['upsidedown', -0.39, 0.82, -4], { fx: 'crowd' }],
  [130, ['armsup', -0.46, 0, -34], ['upsidedown', -0.85, 0.62, -42], { e: 'speedup' }],
  [1, bridge ? ['bridge', -0.5] : airborne('onback', -0.6, 0.45, 56), airborne('onback', -0.95, 0.62, 48)],
  [120, bridge ? ['bridge', -0.5] : ['onback', -0.6], ['onback', -1.42], { e: 'speedup', fx: 'slam', front: 'a' }],
  ...dust(bridge ? ['bridge', -0.5] : ['onback', -0.6], -1.42),
]);
/** Belly-to-belly, exploder, gutwrench: thrown clear instead of falling with him. */
const throwBack = (far: number, high: number) => keys([
  ...lockUp(0.24),
  [170, ['grip', -0.26, 0, -12], ['folded', -0.06, 0.4, -20], { e: 'slowdown', front: 'd' }],
  [1, ['grip', -0.26, 0, -12], ['upsidedown', -0.14, 0.48, 58]],
  [200, ['armsup', -0.34, 0, -20], ['upsidedown', -0.6, high, -20], { e: 'slowdown', fx: 'whoosh' }],
  [260, ['bridge', -0.4], ['upsidedown', -far, -0.2, -86], { e: 'speedup', fx: 'slam', front: 'a' }],
  [10, ['kneel', -0.4, 0, 0, -1], ['onback', -far]],
  ...dust(['kneel', -0.4, 0, 0, -1], -far),
]);
/** Lifted and driven down in front of the attacker, flat on his back. */
const slam = (high: number, hang: number, end: PoseName) => keys([
  ...lockUp(0.28),
  [230, ['grip', -0.24, 0, -8], ['folded', -0.02, 0.5, -10], { e: 'slowdown', front: 'd' }],
  [180, ['armsup', -0.2, 0, -4], ['onback', -0.14, high, 0], { e: 'slowdown' }],
  [hang, ['armsup', -0.2, 0, -4], ['onback', -0.14, high, 0], { fx: 'crowd' }],
  [190, [end, -0.05, 0, 14], ['onback', 0.5, 0, 8], { e: 'speedup', fx: 'slam', front: 'a' }],
  [10, [end, -0.05, 0, 6], ['onback', 0.5]],
  ...dust([end, -0.05, 0, 4], 0.5),
]);
const powerbomb = (hang: number) => keys([
  ...lockUp(0.3),
  [130, ['grip', -0.3, 0, 8], ['reach', -0.02, 0, -12]],
  [250, ['grip', -0.26, 0, -6], ['upsidedown', 0, 0.5, 40], { e: 'slowdown', front: 'd' }],
  [190, ['armsup', -0.22, 0, -4], ['sit', 0.08, 0.92, 0], { e: 'slowdown' }],
  [hang, ['armsup', -0.22, 0, -6], ['sit', 0.06, 0.95, -4], { fx: 'crowd' }],
  [210, ['reach', -0.08, 0, 10], ['onback', 0.5, 0, 20], { e: 'speedup', fx: 'slam', front: 'a' }],
  [10, ['reach', -0.08, 0, 4], ['onback', 0.5]],
  ...dust(['kneel', -0.1], 0.5),
]);
/** Dropped on the top of his head. */
const piledriver = (hang: number) => keys([
  ...lockUp(0.3),
  [260, ['grip', -0.24, 0, -8], ['upsidedown', 0.02, 0.36, 12], { e: 'slowdown', front: 'a' }],
  [hang, ['grip', -0.22, 0.04, -4], ['upsidedown', 0.02, 0.4, 0], { fx: 'crowd' }],
  [130, ['sit', -0.2, 0, 0], ['upsidedown', 0.04, 0, 0], { e: 'speedup', fx: 'slam' }],
  [170, ['sit', -0.2], ['upsidedown', 0.06, 0.02, 6]],
  [130, ['sit', -0.22], ['upsidedown', 0.2, 0, 44], { e: 'speedup' }],
  [1, ['sit', -0.22], airborne('onback', 0.3, 0.45, -46, -1)],
  [120, ['kneel', -0.3], ['onback', 0.56, 0, 0, -1], { e: 'speedup' }],
  [260, ['kneel', -0.3], ['onback', 0.56, 0, 0, -1]],
]);
/** Front headlock, then falls back and plants him face first. */
const ddt = (spin: boolean) => keys([
  ...lockUp(0.3),
  [200, ['headlock', -0.32], ['reach', 0, 0, -10], { front: 'a' }],
  ...(spin
    ? ([
        [130, ['headlock', 0, 0.1, 0, -1], ['reach', 0, 0, -10]],
        [130, ['headlock', -0.34, 0.12, 0, 1], ['reach', -0.02, 0, -10]],
      ] as Step[])
    : []),
  [90, ['headlock', -0.32, 0.06, 4], ['reach', 0, 0.03, -10]],
  [110, ['headlock', -0.44, 0, -34], ['reach', -0.08, 0.06, -40], { e: 'speedup' }],
  [1, airborne('onback', -0.6, 0.42, 56), airborne('onbelly', -0.1, 0.46, -44)],
  [100, ['onback', -0.72], airborne('onbelly', -0.12, 0.36, -40), { e: 'speedup', fx: 'slam' }],
  ...facePlant(['onback', -0.72], -0.02),
]);
/** Head on the mat, legs still in the air, then the rest of him comes down. */
const facePlant = (a: Body, x: number): Step[] => [
  [90, a, airborne('onbelly', x - 0.08, 0.4, -46), { e: 'slowdown' }],
  [150, a, ['onbelly', x], { e: 'speedup' }],
  [280, a, ['onbelly', x]],
];
/** Turns his back, hooks the head over his shoulder and drops with him. */
const cutter = () => keys([
  ...walkIn(0.42),
  [150, ['headlock', -0.24, 0, 0, -1], ['reach', 0.02, 0, -8], { front: 'a' }],
  [150, ['headlock', -0.32, 0.2, 14, -1], ['reach', 0, 0.12, -24], { e: 'slowdown', fx: 'crowd' }],
  [1, airborne('onback', -0.5, 0.62, -60, -1), airborne('onbelly', -0.02, 0.6, -40)],
  [150, ['onback', -0.74, 0, 0, -1], airborne('onbelly', -0.04, 0.36, -38), { e: 'speedup', fx: 'slam' }],
  ...facePlant(['onback', -0.74, 0, 0, -1], 0.04),
]);
/** Swung round the attacker's body before the drop. */
const whirl = () => keys([
  ...lockUp(0.26),
  [170, ['grip', -0.22], ['folded', 0.2, 0.5, 20], { e: 'slowdown', front: 'd' }],
  [130, ['grip', -0.22, 0, 0, -1], ['upsidedown', -0.5, 0.6, 0], { e: 'steady', fx: 'whoosh', front: 'a' }],
  [130, ['grip', -0.22], ['folded', 0.2, 0.62, 10, -1], { e: 'steady', front: 'd' }],
  [190, ['kneel', -0.2, 0, 6], ['onback', 0.46, 0, 8], { e: 'speedup', fx: 'slam', front: 'a' }],
  [10, ['kneel', -0.2], ['onback', 0.46]],
  ...dust(['kneel', -0.2], 0.46),
]);
/** Leaps up, scissors his head and whips him over. */
const rana = () => keys([
  ...walkIn(0.7),
  [90, ['kneel', -0.62], FOE],
  [210, ['sit', -0.12, 0.82, 0], ['stand', 0, 0, -3], { e: 'slowdown', fx: 'hit', front: 'a' }],
  [160, ['upsidedown', -0.3, 0.42, 10], ['folded', -0.05, 0.05, 0], { e: 'steady', fx: 'whoosh' }],
  [230, ['kneel', -0.4, 0], ['upsidedown', -1, 0, -80], { e: 'speedup', fx: 'slam' }],
  [10, ['kneel', -0.4, 0, 0, -1], ['onback', -1.1]],
  ...dust(['kneel', -0.4, 0, 0, -1], -1.1),
]);
const spinebuster = () => keys([
  ...walkIn(0.5),
  [150, ['grip', -0.24, 0, 10], ['folded', 0.02, 0.1], { fx: 'hit' }],
  [190, ['grip', -0.1, 0, -4], ['sit', 0.02, 0.55, 0], { e: 'slowdown', front: 'd' }],
  [120, ['grip', 0, 0, 0, -1], ['sit', -0.1, 0.55, 0, -1]],
  [180, ['kneel', -0.02, 0, -6, -1], ['onback', -0.6, 0, -8, -1], { e: 'speedup', fx: 'slam', front: 'a' }],
  [10, ['kneel', -0.02, 0, 0, -1], ['onback', -0.6, 0, 0, -1]],
  ...dust(['kneel', -0.02, 0, 0, -1], -0.6, -1),
]);

/* ---------- From behind: he starts turned away. ---------- */
const BACK: Body = ['backturned', 0, 0, 0, -1];
const german = (hang: number, bridge: boolean) => keys([
  ...walkIn(0.34, BACK),
  [170, ['grip', -0.2], ['stand', 0, 0, 0, -1], { front: 'd' }],
  [180, ['grip', -0.22, 0, -14], ['hurt', -0.12, 0.3, -34, -1], { e: 'slowdown' }],
  [hang, ['hurt', -0.34, 0, -34], ['hurt', -0.44, 0.6, -96, -1], { e: 'steady', fx: 'crowd' }],
  [200, ['bridge', -0.42], ['upsidedown', -0.92, 0, -24, -1], { e: 'speedup', fx: 'slam', front: 'a' }],
  [220, ['bridge', -0.42], ['upsidedown', -0.92, 0.02, -28, -1]],
  [200, bridge ? ['bridge', -0.42] : ['onback', -0.5], ['onback', -1.1, 0, 0, -1]],
  [240, bridge ? ['bridge', -0.42] : ['onback', -0.5], ['onback', -1.1, 0, 0, -1]],
]);
const backAttack = () => keys([
  ...walkIn(0.56, BACK),
  [170, ['armsup', -0.5, 0.02, -8], BACK, { e: 'slowdown' }],
  [90, ['swing', -0.32, 0, 10], ['hurt', 0.05, 0, 14, -1], { e: 'speedup', fx: 'hit' }],
  [210, ['swing', -0.3, 0, 8], ['reach', 0.12, 0, 6, -1]],
  [220, ['stand', -0.5], ['kneel', 0.1, 0, 0, -1]],
  [230, ['stand', -0.55], ['stand', 0]],
]);
const rollUp = () => keys([
  ...walkIn(0.34, BACK),
  [150, ['kneel', -0.24], ['stand', 0, 0, 0, -1]],
  [230, ['kneel', -0.3, 0, -10], ['folded', -0.1, 0.05, -50, -1], { e: 'speedup' }],
  [190, ['onbelly', 0.02, 0.1], ['onback', 0, 0], { e: 'speedup', fx: 'slam' }],
  [300, ['onbelly', 0.02, 0.1], ['onback', 0, 0]],
]);

/* ---------- On a downed man. ---------- */
const DOWN: Body = ['onback', 0];
const stomp = () => keys([
  ...walkIn(0.36, DOWN),
  [170, ['kick', -0.4, 0.05, -6], DOWN, { e: 'slowdown' }],
  [90, ['step1', -0.22, 0, 6], ['onback', 0, 0.03], { e: 'speedup', fx: 'hit' }],
  [150, ['kick', -0.4, 0.05, -6], DOWN, { e: 'slowdown' }],
  [90, ['step1', -0.22, 0, 6], ['onback', 0, 0.03], { e: 'speedup', fx: 'hit' }],
  [220, ['stand', -0.45], DOWN],
]);
const elbowDrop = () => keys([
  ...walkIn(0.5, DOWN),
  [170, ['armsup', -0.42, 0, -6], DOWN],
  [180, airborne('onbelly', -0.16, 0.72, -14), DOWN, { e: 'slowdown' }],
  [150, ['onbelly', 0.05, 0.06], ['onback', 0, 0], { e: 'speedup', fx: 'slam' }],
  [90, ['onbelly', 0.03, 0.1], ['onback', 0, 0.04], { e: 'slowdown' }],
  [100, ['onbelly', 0, 0], DOWN, { e: 'speedup' }],
  [240, ['kneel', -0.35], DOWN],
]);
const legDrop = () => keys([
  ...walkIn(0.55, DOWN),
  [110, ['kneel', -0.5], DOWN],
  [200, ['sit', -0.1, 0.55, -6], DOWN, { e: 'slowdown' }],
  [160, ['sit', 0.05, 0.06, 0], ['onback', 0, 0], { e: 'speedup', fx: 'slam' }],
  [330, ['sit', 0.05, 0.04], DOWN],
  [220, ['kneel', -0.35], DOWN],
]);
const fistDrop = () => keys([
  ...walkIn(0.42, DOWN),
  [180, ['armsup', -0.3], DOWN],
  [140, ['kneel', -0.12, 0, 14], ['onback', 0, 0.03], { e: 'speedup', fx: 'hit' }],
  [280, ['kneel', -0.16], DOWN],
]);

/* ---------- Holds. He is turned over so his head points the way the attacker faces. ---------- */
const BELLY: Body = ['onbelly', 0, 0, 0, -1];
/** Up to three wrenches with the same two bodies. */
const wrench = (a: Body, d: Body, lean = 5): Step[] => {
  const [ap, ax, ay = 0, ar = 0, af = 1] = a;
  const back: Body = [ap, ax, ay, ar - lean * af, af];
  return [
    [160, a, d, { fx: 'hit' }],
    [260, back, d, { e: 'slowdown' }],
    [220, a, d],
    [260, back, d, { e: 'slowdown', fx: 'hit' }],
    [220, a, d],
    [300, back, d, { e: 'slowdown', fx: 'crowd' }],
  ];
};
const turnOver = (): Step[] => [
  ...walkIn(0.42, DOWN),
  [170, ['reach', -0.36], DOWN],
  [200, ['reach', -0.3], BELLY, { front: 'a' }],
];
/** Sits on his lower back facing the same way he does, and pulls the chin up and back. */
const camelClutch = () => keys([
  ...turnOver(),
  [240, ['sitpull', 0, 0.1, 8], BELLY, { e: 'slowdown' }],
  ...wrench(['sitpull', -0.02, 0.1, 10], ['bellypulled', 0, 0, 0, -1], 8),
]);
/** Faces his feet, sits on his back and folds the legs. */
const crab = () => keys([
  ...turnOver(),
  [240, ['sitpull', -0.06, 0.1, 0, -1], BELLY, { e: 'slowdown' }],
  ...wrench(['sitpull', -0.06, 0.1, 0, -1], ['onbelly', 0, 0, 0, -1], 7),
]);
/** Stands at the feet and twists an ankle or knee. */
const legLock = (pose: PoseName) => keys([
  ...turnOver(),
  [220, [pose, -0.46], BELLY, { e: 'slowdown' }],
  ...wrench([pose, -0.46], ['onbelly', 0, 0, 0, -1], 9),
]);
const armbar = () => keys([
  ...walkIn(0.42, DOWN),
  [190, ['kneel', -0.1], DOWN],
  [230, ['sit', 0.18, 0, -14, -1], DOWN, { e: 'slowdown', front: 'a' }],
  ...wrench(['sit', 0.18, 0, -14, -1], DOWN, 8),
]);
const crossface = () => keys([
  ...turnOver(),
  [230, ['onbelly', 0.06, 0.12], BELLY, { e: 'slowdown' }],
  ...wrench(['onbelly', 0.04, 0.12, -6], ['bellypulled', 0, 0, 0, -1], 5),
]);
/** From behind, dragged down to one knee. */
const sleeper = () => keys([
  ...walkIn(0.32, BACK),
  [200, ['headlock', -0.2], ['stand', 0, 0, 0, -1], { front: 'a' }],
  [300, ['headlock', -0.2, 0, -5], ['kneel', 0, 0, 0, -1]],
  ...wrench(['headlock', -0.2, 0, -2], ['kneel', 0, 0, 0, -1], 5),
]);

/* ---------- Running. ---------- */
const whip = () => keys([
  ...walkIn(0.44),
  [160, ['grip', -0.36], ['reach', 0]],
  [170, ['swing', -0.3], ['run', 0.15, 0, 0, -1], { e: 'speedup', fx: 'whoosh' }],
  [360, ['stand', -0.4], ['hurt', 0, 0, 8, 1, { at: 'farRope' }], { e: 'steady', fx: 'rope' }],
  [110, ['step1', -0.4], ['run', -0.06, 0, 0, 1, { at: 'farRope' }]],
  [330, ['clothesline', -0.3], ['hurt', 0.1, 0, 10], { e: 'steady', fx: 'hit' }],
  ...topple(['clothesline', -0.16, 0, 8], ['clothesline', -0.2], 0.3),
  [300, ['stand', -0.4], ['onback', 0.3]],
]);
const lariat = () => keys([
  ...runUp(),
  [330, ['clothesline', -0.56, 0, 4], ['stand', 0], { e: 'steady' }],
  [70, ['clothesline', -0.36, 0, 6], ['hurt', 0.06, 0.05, 24], { e: 'steady', fx: 'hit' }],
  ...topple(['clothesline', -0.04, 0, 12], ['step1', 0.16, 0, 6], 0.5),
  [300, ['stand', 0.24], ['onback', 0.5]],
]);
const runningBoot = () => keys([
  ...runUp(),
  [330, ['kick', -0.6, 0.04, -10], FOE, { e: 'steady' }],
  [80, ['kick', -0.4, 0.04, -12], ['hurt', 0.06, 0, 18], { e: 'steady', fx: 'hit' }],
  ...fall(['kick', -0.3, 0, -4], ['stand', -0.34], 0.7),
]);
const runningDropkick = () => keys([
  ...runUp(),
  [300, ['kneel', -0.95, 0], FOE, { e: 'steady' }],
  ...dropkickHit(-0.65),
]);
/** Shoulder first at the waist, then rides him down. */
const spear = () => keys([
  ...runUp(),
  [290, airborne('onbelly', -0.95, 0.42, 4), FOE, { e: 'steady' }],
  [90, airborne('onbelly', -0.56, 0.46, 2), ['hurt', 0.04, 0, 10], { e: 'steady', fx: 'hit' }],
  [100, airborne('onbelly', -0.2, 0.46, 4), ['hurt', 0.3, 0.05, 36], { e: 'steady' }],
  [1, airborne('onbelly', -0.2, 0.46, 4), airborne('onback', 0.34, 0.45, -54)],
  [130, ['onbelly', 0.32, 0.1], ['onback', 0.6], { e: 'speedup', fx: 'slam' }],
  [120, ['onbelly', 0.42, 0.08], ['onback', 0.68], { e: 'slowdown' }],
  [280, ['onbelly', 0.42, 0.08], ['onback', 0.68]],
]);
const shoulderBlock = () => keys([
  ...runUp(),
  [300, ['grip', -0.6, 0, 12], FOE, { e: 'steady' }],
  [90, ['grip', -0.24, 0.06, 18], ['hurt', 0.08, 0, 18], { e: 'steady', fx: 'hit' }],
  ...fall(['grip', -0.08, 0, 6], ['stand', -0.1], 0.74),
]);
/** Sideways through the air, chest to chest. */
const crossbodyHit = (): Step[] => [
  [90, ['onbelly', -0.14, 0.52, -4], ['hurt', 0.08, 0, 16], { e: 'steady', fx: 'hit' }],
  [100, ['onbelly', 0.08, 0.42, 4], ['hurt', 0.24, 0.03, 36], { e: 'steady' }],
  [1, ['onbelly', 0.08, 0.42, 4], airborne('onback', 0.28, 0.48, -54)],
  [130, ['onbelly', 0.42, 0.12], ['onback', 0.56], { e: 'speedup', fx: 'slam' }],
  [320, ['onbelly', 0.5, 0.1], ['onback', 0.56]],
];
const crossbody = () => keys([
  ...runUp(),
  [280, ['kneel', -0.95], FOE, { e: 'steady' }],
  [200, ['onbelly', -0.42, 0.56, -10], ['stand', 0], { e: 'slowdown', fx: 'whoosh' }],
  ...crossbodyHit(),
]);

/* ---------- Off the top rope. The climb is its own turn, so a dive starts on the post. ---------- */
const perch = (d: Body): Step[] => [
  [0, ['kneel', 0, 0, 0, 1, { at: 'post' }], d],
  [260, ['armsup', 0, 0, 0, 1, { at: 'post' }], d, { e: 'slowdown', fx: 'crowd' }],
  [300, ['armsup', 0, 0.02, 0, 1, { at: 'post' }], d],
  [130, ['kneel', 0.02, 0, 6, 1, { at: 'post' }], d, { e: 'speedup' }],
];
const land = (x: number): Step[] => [
  [90, ['onbelly', x, 0.2], ['onback', 0, 0.05], { e: 'slowdown' }],
  [110, ['onbelly', x, 0.1], DOWN, { e: 'speedup' }],
  [330, ['onbelly', x, 0.1], DOWN],
];
const splash = () => keys([
  ...perch(DOWN),
  [430, ['onbelly', 0.05, 0.1, 0, 1, { arc: 0.42 }], DOWN, { e: 'speedup', fx: 'slam' }],
  ...land(0.05),
]);
/** Tucks at the top, then opens out flat. */
const frogSplash = () => keys([
  ...perch(DOWN),
  [230, ['kneel', -1, 1.35, 10], DOWN, { e: 'slowdown', fx: 'whoosh' }],
  [120, ['onbelly', -0.6, 1.3, 4], DOWN, { e: 'steady' }],
  [250, ['onbelly', 0.05, 0.1, 0], DOWN, { e: 'speedup', fx: 'slam' }],
  ...land(0.05),
]);
/** Faces the crowd and flips backwards onto him. */
const moonsault = () => keys([
  [0, ['kneel', 0, 0, 0, -1, { at: 'post' }], DOWN],
  [260, ['armsup', 0, 0, 0, -1, { at: 'post' }], DOWN, { e: 'slowdown', fx: 'crowd' }],
  [260, ['kneel', 0, 0, 0, -1, { at: 'post' }], DOWN],
  [230, ['hurt', -1.1, 1.2, 130, -1], DOWN, { e: 'slowdown', fx: 'whoosh' }],
  [150, ['hurt', -0.6, 1.1, 230, -1], DOWN, { e: 'steady' }],
  [10, ['onbelly', -0.55, 1.05, -30, 1], DOWN, { e: 'steady' }],
  [220, ['onbelly', 0.05, 0.1, 0, 1], DOWN, { e: 'speedup', fx: 'slam' }],
  ...land(0.05),
]);
const divingElbow = () => keys([
  ...perch(DOWN),
  [260, airborne('onbelly', -0.8, 1.6, -12), DOWN, { e: 'slowdown', fx: 'whoosh' }],
  [280, ['onbelly', 0, 0.1], DOWN, { e: 'speedup', fx: 'slam' }],
  ...land(0),
]);
const missileDropkick = () => keys([
  ...perch(FOE),
  [270, airborne('onback', -1.25, 1.3, 24), FOE, { e: 'slowdown', fx: 'whoosh' }],
  [150, airborne('onback', -0.64, 0.72, 8), ['hurt', 0.05, 0, 14], { e: 'steady', fx: 'hit' }],
  [90, airborne('onback', -0.6, 0.5, 4), ['hurt', 0.34, 0.05, 36], { e: 'steady' }],
  [1, airborne('onback', -0.6, 0.5, 4), airborne('onback', 0.38, 0.5, -54)],
  [150, ['onback', -0.6], ['onback', 0.76], { e: 'speedup', fx: 'slam' }],
  [340, ['onback', -0.6], ['onback', 0.76]],
]);
const divingCrossbody = () => keys([
  ...perch(FOE),
  [270, ['onbelly', -0.95, 1.05, -8], FOE, { e: 'slowdown', fx: 'whoosh' }],
  [140, ['onbelly', -0.34, 0.68, 6], FOE, { e: 'steady' }],
  ...crossbodyHit(),
]);

/* ---------- He is on the top rope and the attacker is on the mat. x is measured from him. ---------- */
const shoveOff = () => keys([
  [0, ['run', START], ['armsup', 0, 0.62, 0, 1, { at: 'farRope' }]],
  [320, ['reach', -0.4, 0, 0, 1, { at: 'farRope' }], ['armsup', 0, 0.62, 0, 1, { at: 'farRope' }], { e: 'steady' }],
  [120, ['armsup', -0.32, 0, 6, 1, { at: 'farRope' }], ['hurt', 0, 0.62, -20, 1, { at: 'farRope' }], { e: 'speedup', fx: 'hit' }],
  [330, ['stand', -0.2, 0, 0, 1, { at: 'farRope' }], ['hurt', -0.7, 0, -88, 1, { at: 'farRope' }], { e: 'speedup', fx: 'slam' }],
  [10, ['stand', -0.2, 0, 0, -1, { at: 'farRope' }], ['onbelly', -0.7, 0, 0, 1, { at: 'farRope' }]],
  [320, ['stand', -0.2, 0, 0, -1, { at: 'farRope' }], ['onbelly', -0.7, 0, 0, 1, { at: 'farRope' }]],
]);
const superplex = () => keys([
  [0, ['run', START], ['sit', 0, 0.62, 0, 1, { at: 'farRope' }]],
  [330, ['reach', -0.34, 0, 0, 1, { at: 'farRope' }], ['sit', 0, 0.62, 0, 1, { at: 'farRope' }], { e: 'steady' }],
  [260, ['grip', -0.26, 0.4, 0, 1, { at: 'farRope' }], ['sit', 0, 0.62, 0, 1, { at: 'farRope' }], { fx: 'hit' }],
  [260, ['armsup', -0.3, 0.44, -8, 1, { at: 'farRope' }], ['upsidedown', -0.3, 1.24, 0, 1, { at: 'farRope' }], { e: 'slowdown', front: 'd' }],
  [240, ['armsup', -0.3, 0.44, -10, 1, { at: 'farRope' }], ['upsidedown', -0.32, 1.26, -4, 1, { at: 'farRope' }], { fx: 'crowd' }],
  [330, ['armsup', -0.7, 0.1, -76, 1, { at: 'farRope' }], ['upsidedown', -1.4, -0.2, -84, 1, { at: 'farRope' }], { e: 'speedup', fx: 'slam' }],
  [10, ['onback', -0.9, 0, 0, 1, { at: 'farRope' }], ['onback', -1.5, 0, 0, 1, { at: 'farRope' }]],
  [90, ['onback', -0.9, 0.06, 0, 1, { at: 'farRope' }], ['onback', -1.5, 0.08, 0, 1, { at: 'farRope' }], { e: 'slowdown' }],
  [340, ['onback', -0.9, 0, 0, 1, { at: 'farRope' }], ['onback', -1.5, 0, 0, 1, { at: 'farRope' }]],
]);

/* ---------- Weapons. w is the angle of the weapon in his hands. ---------- */
const overheadSmash = (wind: number, follow: number) => keys([
  [0, ['walk', START], FOE, { w: -60 }],
  [280, ['armsup', -0.66, 0, 0], FOE, { e: 'slowdown', w: -100 }],
  [wind, ['armsup', -0.74, 0, -12], FOE, { e: 'slowdown', w: -135 }],
  [100, ['swing', -0.56, 0, 6], ['hurt', 0.05, 0, 8], { e: 'speedup', w: 0, fx: 'hit' }],
  [90, ['swing', -0.54, 0, 10], ['reach', 0.05, 0, -10], { w: follow }],
  [230, ['swing', -0.56, 0, 6], ['kneel', 0.08], { w: follow }],
  [240, ['stand', -0.7], ['onbelly', 0.1, 0], { w: 40, fx: 'slam' }],
  [220, ['stand', -0.7], ['onbelly', 0.1, 0], { w: 40 }],
]);
const sideSwing = (reach: number) => keys([
  [0, ['walk', START], FOE, { w: -60 }],
  [280, ['windup', -0.72, 0, 0], FOE, { e: 'slowdown', w: -110 }],
  [220, ['windup', -0.78, 0, -10], FOE, { e: 'slowdown', w: -130 }],
  [90, ['swing', -reach, 0, 4], ['hurt', 0.06, 0, 14], { e: 'speedup', w: -4, fx: 'hit' }],
  [100, ['swing', -reach + 0.04, 0, 10], ['hurt', 0.28, 0.05, 36], { e: 'slowdown', w: 26 }],
  [1, ['swing', -reach + 0.04, 0, 10], airborne('onback', 0.32, 0.5, -54), { w: 26 }],
  [140, ['swing', -reach, 0, 6], LAID, { e: 'speedup', w: 34, fx: 'slam' }],
  [320, ['stand', -0.7], LAID, { w: 40 }],
]);
const poke = () => keys([
  [0, ['walk', START], FOE, { w: -10 }],
  [280, ['grip', -0.86, 0, 0], FOE, { e: 'slowdown', w: 0 }],
  [120, ['swing', -0.66, 0, 4], FOE, { e: 'speedup', w: 6, fx: 'hit' }],
  [210, ['swing', -0.68], ['reach', 0.05, 0, -8], { w: 6 }],
  [200, ['armsup', -0.62, 0, -10], ['reach', 0.05, 0, -12], { w: -130, e: 'slowdown' }],
  [100, ['swing', -0.54, 0, 10], ['onbelly', 0.05, 0], { w: 24, e: 'speedup', fx: 'hit' }],
  [330, ['stand', -0.7], ['onbelly', 0.05, 0], { w: 40 }],
]);

/* ---------- The list. ---------- */
const UP: Stance[] = ['up'];
const rules = (
  stamina: number,
  momentum: number,
  power: number,
  leaves: Stance,
  foe: Stance[] = UP,
  foeHealthMax = 100,
  myStaminaMin = 0
): MoveRules => ({ stamina, momentum, foe, foeHealthMax, myStaminaMin, power, leaves });

const list: MoveSpec[] = [];
const add = (group: MoveGroup, r: MoveRules, names: string, make: () => MoveKey[]) => {
  for (const [name = '', id = moveId(name)] of names.split('|').map((n) => n.split('@'))) { // "Name@old_id"
    list.push({ id, name, group, rules: { ...r, foe: [...r.foe] }, keys: make() });
  }
};

// Light shots cost a little wind and earn momentum. Heavy ones cost more and can floor him.
add('strike', rules(4, 0, 0.85, 'up'), 'Quick Jabs', jabs);
add('strike', rules(5, 0, 0.95, 'up'), 'Knife-Edge Chop|Snap Chop@blaze_chop', chop);
add('strike', rules(6, 0, 1, 'back'), 'Heavy Forearm|Forearm Smash@iron_forearm', () => forearm(10));
add('strike', rules(6, 0, 1, 'up'), 'Elbow Smash', () => forearm(18));
add('strike', rules(6, 0, 1, 'up'), 'Headbutt', headbutt);
add('strike', rules(7, 0, 1.05, 'back'), 'European Uppercut', uppercut);
add('strike', rules(7, 0, 1.05, 'back'), 'Spinning Backfist', spinFist);
add('strike', rules(7, 0, 1, 'up'), 'Body Kick', () => kick(0, false));
add('strike', rules(12, 10, 1.25, 'down', UP, 85), 'Haymaker', haymaker);
add('strike', rules(12, 10, 1.25, 'down', UP, 85), 'Big Boot', () => kick(8, true));
add('strike', rules(14, 15, 1.35, 'down', UP, 75), 'Superkick', () => kick(16, true));
add('strike', rules(12, 10, 1.2, 'down', UP, 90), 'Dropkick|Snap Dropkick@volt_dropkick', dropkick);
add('strike', rules(13, 10, 1.25, 'down', UP, 85), 'Enzuigiri Kick', enzuigiri);
add('strike', rules(4, 0, 1.1, 'down'), 'Low Blow', lowBlow);

add('grapple', rules(18, 0, 1.15, 'down'), 'Snap Suplex', () => suplex(60, false));
add('grapple', rules(22, 10, 1.3, 'down', UP, 85), 'Northern Lights', () => suplex(90, true));
add('grapple', rules(24, 15, 1.35, 'down', UP, 80), 'Fisherman Buster|Spinning Vertical Suplex@cyclone_suplex', () => suplex(300, false));
add('grapple', rules(20, 5, 1.2, 'down', UP, 90), 'Belly-to-Belly', () => throwBack(1.2, 0.8));
add('grapple', rules(22, 10, 1.3, 'down', UP, 80), 'Exploder Suplex', () => throwBack(1.45, 0.95));
add('grapple', rules(22, 10, 1.3, 'down', UP, 80), 'Gutwrench Throw', () => throwBack(1.3, 0.9));
add('grapple', rules(20, 5, 1.2, 'down', UP, 90), 'Sidewalk Slam|Body Slam', () => slam(0.6, 60, 'reach'));
add('grapple', rules(28, 25, 1.5, 'down', UP, 65, 35), 'Gorilla Press Slam@anvil_press_slam|Sit-Out Tombstone Slam@titan_pile_slam|Military Press Slam@solar_flare_slam', () => slam(1.02, 420, 'reach'));
add('grapple', rules(22, 10, 1.3, 'down', UP, 80), 'Tilt-a-Whirl Slam', whirl);
add('grapple', rules(22, 10, 1.3, 'down', UP, 80), 'Spinebuster@iron_spinebuster|Spinning Spinebuster@foundry_buster', spinebuster);
add('grapple', rules(20, 10, 1.3, 'down', UP, 80), 'Spike DDT@ddt_spike', () => ddt(false));
add('grapple', rules(22, 15, 1.35, 'down', UP, 75), 'Swinging Neckbreaker@tornado_neckbreaker', () => ddt(true));
add('grapple', rules(26, 40, 1.7, 'down', UP, 50, 30), 'Running Cutter@apex_cutter|Sit-Out Jawbreaker@crown_breaker', cutter);
add('grapple', rules(20, 15, 1.3, 'down', UP, 80), 'Hurricanrana@volt_hurricanrana', rana);
add('grapple', rules(28, 30, 1.55, 'down', UP, 60, 35), 'Powerbomb@blaze_powerbomb', () => powerbomb(180));
add('grapple', rules(34, 50, 1.9, 'down', UP, 40, 40), 'Sit-Out Powerbomb@meteor_powerbomb|Release Powerbomb@gravity_bomb', () => powerbomb(420));
add('grapple', rules(34, 50, 1.9, 'down', UP, 40, 40), 'Michinoku Driver@avalanche_driver|Tombstone Piledriver@iron_coffin', () => piledriver(420));

const behind: Stance[] = ['back'];
add('behind', rules(5, 0, 1.1, 'up', behind), 'Forearm to the Back', backAttack);
add('behind', rules(22, 10, 1.35, 'down', behind, 90), 'German Suplex', () => german(120, true));
add('behind', rules(26, 20, 1.5, 'down', behind, 75), 'Dragon Suplex@storm_dragon_suplex', () => german(260, true));
add('behind', rules(26, 20, 1.5, 'down', behind, 75), 'Backdrop Driver', () => german(200, false));
add('behind', rules(34, 50, 1.9, 'down', behind, 45, 40), 'High-Angle Dragon Suplex@hyper_dragon', () => german(420, true));
add('behind', rules(10, 0, 0.3, 'down', behind), 'Roll-Up', rollUp);

const floor: Stance[] = ['down'];
add('ground', rules(4, 0, 0.75, 'down', floor), 'Stomp', stomp);
add('ground', rules(8, 0, 1, 'down', floor), 'Elbow Drop', elbowDrop);
add('ground', rules(10, 5, 1.1, 'down', floor), 'Leg Drop', legDrop);
add('ground', rules(6, 0, 0.9, 'down', floor), 'Fist Drop', fistDrop);

add('hold', rules(16, 0, 0.8, 'down', floor), 'Camel Clutch', camelClutch);
add('hold', rules(18, 10, 0.95, 'down', floor, 80), 'Boston Crab@ironjaw_boston_crab', crab);
add('hold', rules(22, 30, 1.2, 'down', floor, 55), 'High-Angle Boston Crab@iron_vise_crab', crab);
add('hold', rules(22, 30, 1.2, 'down', floor, 55), 'Cross Armbar@anchor_armbar', armbar);
add('hold', rules(22, 30, 1.2, 'down', floor, 55), 'Ankle Lock@keystone_ankle_lock', () => legLock('grip'));
add('hold', rules(22, 30, 1.2, 'down', floor, 55), 'Figure-Four Leglock@grindstone_leglock', () => legLock('headlock'));
add('hold', rules(22, 30, 1.2, 'down', floor, 55), 'Crossface@undertow_crossface|Rolling Crossface@vortex_clutch', crossface);
add('hold', rules(22, 30, 1.2, 'back', behind, 55), 'Sleeper Hold@midnight_sleeper|Body Scissors Sleeper@eclipse_lock', sleeper);

add('running', rules(14, 0, 1.2, 'down'), 'Irish Whip Clothesline', whip);
add('running', rules(15, 5, 1.25, 'down', UP, 95), 'Running Lariat|Running Clothesline@anvil_lariat', lariat);
add('running', rules(24, 40, 1.7, 'down', UP, 50, 30), 'Wind-Up Lariat@thunder_lariat', lariat);
add('running', rules(16, 5, 1.25, 'down', UP, 90), 'Running Dropkick', runningDropkick);
add('running', rules(14, 0, 1.2, 'down'), 'Flying Shoulder Block', shoulderBlock);
add('running', rules(20, 20, 1.45, 'down', UP, 70), 'Spear', spear);
add('running', rules(16, 5, 1.25, 'down', UP, 90), 'Flying Crossbody', crossbody);
add('running', rules(16, 10, 1.3, 'down', UP, 85), 'Running Big Boot', runningBoot);

add('diving', rules(18, 10, 1.45, 'down', floor), 'Diving Elbow Drop', divingElbow);
add('diving', rules(18, 10, 1.45, 'down', floor), 'Top Rope Splash', splash);
add('diving', rules(24, 25, 1.7, 'down', floor, 75), 'Moonsault', moonsault);
add('diving', rules(22, 20, 1.6, 'down', floor, 80), 'Frog Splash', frogSplash);
add('diving', rules(30, 50, 2, 'down', floor, 45), 'High Frog Splash@starfall_splash', frogSplash);
add('diving', rules(18, 10, 1.4, 'down'), 'Missile Dropkick', missileDropkick);
add('diving', rules(18, 10, 1.4, 'down'), 'Diving Crossbody', divingCrossbody);

add('toprope', rules(8, 0, 1.2, 'down', ['top']), 'Shove Him Off', shoveOff);
add('toprope', rules(26, 20, 1.7, 'down', ['top'], 90), 'Superplex', superplex);

add('weapon', rules(8, 0, 1.3, 'down'), 'Folding Chair', () => overheadSmash(170, 28));
add('weapon', rules(10, 0, 1.4, 'down'), 'Reinforced Steel Chair', () => overheadSmash(240, 34));
add('weapon', rules(6, 0, 1.2, 'down'), 'Kendo Stick|Bamboo Cane', () => sideSwing(0.66));
add('weapon', rules(8, 0, 1.3, 'down'), 'Lead Pipe', () => sideSwing(0.6));
add('weapon', rules(9, 0, 1.35, 'down'), '2x4 Plank', () => sideSwing(0.7));
add('weapon', rules(10, 0, 1.5, 'down'), 'Barbed Wire Bat', () => sideSwing(0.68));
add('weapon', rules(14, 0, 1.6, 'down'), 'Sledgehammer', poke);
add('weapon', rules(10, 0, 1.35, 'down'), 'Trash Can', () => overheadSmash(280, 20));
add('weapon', rules(6, 0, 1.15, 'down'), 'Trash Can Lid', () => overheadSmash(110, 24));

export const BASE_MOVES: readonly MoveSpec[] = list;
