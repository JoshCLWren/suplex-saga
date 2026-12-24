/**
 * Moves reworked from footage of the real thing: grapples, slams and top-rope counters.
 *
 * Useful numbers when editing: a body turns about the middle of its cell, 0.5 above y. An `upsidedown`
 * man's head is 0.38 below that middle and his boots 0.62 above it, so with a negative r his head points
 * the way the attacker faces. A lying man's body is about 0.4 below the middle.
 */
import type { BodyKey, Ease, Fx, MoveKey, PoseName } from '../format';

type Extra = { at?: BodyKey['at']; arc?: number };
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

/** A lying pose in mid-air, placed by the middle of the body: `cx` along the mat, `cy` above it. */
const air = (p: PoseName, cx: number, cy: number, r = 0, f: 1 | -1 = 1): Body => {
  const rad = (r * Math.PI) / 180;
  return [p, cx + 0.4 * Math.sin(rad), cy - 0.5 + 0.4 * Math.cos(rad), r, f];
};

const START = -1.25;
const FOE: Body = ['stand', 0];
const walkIn = (gap: number): Step[] => [
  [0, ['walk', START], FOE],
  [240, ['stand', -gap], FOE, { e: 'slowdown' }],
];
/** Collar and elbow tie-up. */
const tieUp = (): Step[] => [...walkIn(0.46), [150, ['reach', -0.4], ['reach', 0.03], { fx: 'hit' }]];
/** Front facelock: he is bent over with his head under the attacker's arm. */
const faceLock = (): Step[] => [
  ...tieUp(),
  [180, ['headlock', -0.28], ['reach', -0.02, -0.14, -46], { e: 'slowdown', front: 'a' }],
];
/** A standing man as a lying pose stood on its end, so he tips up from his feet instead of floating there. */
const UPRIGHT = air('onback', 0, 0.56, -90);
/** The bounce after he lands, then lying still. */
const settle = (a: Body, x: number, f: 1 | -1 = 1): Step[] => [
  [80, a, ['onback', x, 0.07, 0, f], { e: 'slowdown' }],
  [90, a, ['onback', x, 0, 0, f], { e: 'speedup' }],
  [260, a, ['onback', x, 0, 0, f]],
];

/* ---------- Vertical suplexes: facelock, straight up, fall back together. ---------- */
const UP_A: Body = ['armsup', -0.34, 0, -6];
const vertical = (): Step[] => [
  ...faceLock(),
  [140, ['kneel', -0.26], ['reach', -0.04, -0.15, -52]],
  [160, ['headlock', -0.32, 0, -10], ['upsidedown', -0.18, 0.42, -78], { e: 'slowdown', fx: 'whoosh' }],
  [200, UP_A, ['upsidedown', -0.3, 0.7, 0], { e: 'slowdown' }],
];
/** Both go over backwards; the two of them turn together and hit at once. */
const fallBack = (): Step[] => [
  [130, ['armsup', -0.42, -0.02, -32], ['upsidedown', -0.76, 0.66, -36], { e: 'speedup' }],
  [80, ['armsup', -0.55, -0.06, -58], ['upsidedown', -1.14, 0.36, -68], { e: 'steady' }],
  [1, air('onback', -0.6, 0.34, 34), air('onback', -1.3, 0.42, 24)],
  [100, ['onback', -0.6], ['onback', -1.38], { e: 'speedup', fx: 'slam', front: 'a' }],
  ...settle(['onback', -0.6], -1.38),
];
const snapSuplex = () => keys([...vertical(), [60, UP_A, ['upsidedown', -0.32, 0.72, -5]], ...fallBack()]);
/** Held up there, turning to show the crowd, before it comes down. */
const cycloneSuplex = () => keys([
  ...vertical(),
  [180, ['armsup', -0.34, 0, -4], ['upsidedown', -0.31, 0.72, 3], { fx: 'crowd' }],
  [130, ['armsup', -0.34, 0, 0, -1], ['upsidedown', -0.33, 0.73, -3]],
  [130, ['armsup', -0.34, 0, -8], ['upsidedown', -0.34, 0.72, -6]],
  ...fallBack(),
]);
/** Leg hooked, held, then he sits out and spikes him on the head. */
const fishermanBuster = () => keys([
  ...faceLock(),
  [160, ['kneel', -0.24], ['reach', -0.04, -0.15, -52]],
  [160, ['grip', -0.3, 0, -8], ['upsidedown', -0.06, 0.34, -76], { e: 'slowdown', fx: 'whoosh' }],
  [200, ['grip', -0.3, 0, -6], ['upsidedown', -0.14, 0.62, -12], { e: 'slowdown' }],
  [260, ['grip', -0.3, 0, -8], ['upsidedown', -0.14, 0.65, -8], { fx: 'crowd' }],
  [130, ['sit', -0.34, 0, -8], ['upsidedown', -0.02, -0.1, -8], { e: 'speedup', fx: 'slam' }],
  [150, ['sit', -0.34], ['upsidedown', -0.02, -0.08, -4]],
  [120, ['sit', -0.36], ['upsidedown', 0.14, -0.08, 46], { e: 'speedup' }],
  [1, ['sit', -0.36], air('onback', 0.34, 0.36, -36, -1)],
  [120, ['sit', -0.36], ['onback', 0.54, 0, 0, -1], { e: 'speedup' }],
  [260, ['sit', -0.36], ['onback', 0.54, 0, 0, -1]],
]);
/** Head under his arm, arms round the waist, back into a bridge that pins his shoulders. */
const northernLights = () => keys([
  ...tieUp(),
  [180, ['kneel', -0.2, 0.02, 14], ['reach', 0, 0, -6], { e: 'slowdown', front: 'd' }],
  [150, ['grip', -0.22, 0, -6], ['stand', -0.06, 0.12, -22], { fx: 'whoosh', front: 'a' }],
  [130, ['armsup', -0.3, -0.04, -34], ['stand', -0.26, 0.45, -72], { e: 'steady' }],
  [110, ['armsup', -0.42, -0.08, -62], ['upsidedown', -0.66, 0.46, 24], { e: 'steady' }],
  [110, ['bridge', -0.46], ['upsidedown', -0.88, -0.02, -24], { e: 'speedup', fx: 'slam' }],
  [1, ['bridge', -0.46], air('onback', -1, 0.36, 30)],
  [110, ['bridge', -0.46, 0.04], ['onback', -1.04], { e: 'speedup' }],
  [110, ['bridge', -0.46], ['onback', -1.04], { e: 'speedup' }],
  [500, ['bridge', -0.46], ['onback', -1.04], { fx: 'crowd' }],
]);

/* ---------- Throws: he goes over the top and lands behind, the attacker falls back after him. ---------- */
/** Chest to chest bear hug, hips in, arch, and over. */
const bellyToBelly = () => keys([
  ...tieUp(),
  [200, ['grip', -0.2], ['grip', 0.02], { e: 'slowdown', front: 'a' }],
  [220, ['kneel', -0.18, 0.02, 8], ['grip', 0, 0, 0]],
  [130, ['grip', -0.18, 0.02, -18], ['stand', -0.06, 0.2, -30], { e: 'speedup', fx: 'whoosh' }],
  [130, ['armsup', -0.3, 0, -46], ['stand', -0.34, 0.42, -88], { e: 'steady' }],
  [130, ['armsup', -0.44, -0.08, -68], ['upsidedown', -0.66, 0.34, 20], { e: 'steady' }],
  [1, air('onback', -0.5, 0.3, 24), ['upsidedown', -0.66, 0.34, 20]],
  [170, ['onback', -0.5], air('onback', -1.24, 0.42, 26), { e: 'steady', front: 'd' }],
  [100, ['onback', -0.5], ['onback', -1.36], { e: 'speedup', fx: 'slam' }],
  ...settle(['onback', -0.5], -1.36),
]);
/** Head under his arm from the side, hoisted upright and thrown high over the hip. */
const exploder = () => keys([
  ...tieUp(),
  [200, ['kneel', -0.16, 0, 12], ['headlock', 0.02, 0, -8], { e: 'slowdown', front: 'd' }],
  [180, ['grip', -0.2, 0, -4], ['reach', -0.06, 0.18, -30]],
  [150, ['armsup', -0.28, 0, -18], ['folded', -0.2, 0.52, 30, -1], { e: 'steady', fx: 'whoosh' }],
  [150, ['armsup', -0.36, -0.04, -46], ['upsidedown', -0.52, 0.62, 4], { e: 'slowdown' }],
  [120, ['armsup', -0.46, -0.08, -70], ['upsidedown', -1.02, 0.44, -44], { e: 'speedup' }],
  [1, air('onback', -0.5, 0.3, 24), ['upsidedown', -1.02, 0.44, -44]],
  [120, ['onback', -0.5], ['onback', -1.5], { e: 'speedup', fx: 'slam' }],
  ...settle(['onback', -0.5], -1.5),
]);
/** He is bent over; arms clasp round the waist from above and roll him up and over. */
const gutwrench = () => keys([
  ...tieUp(),
  [170, ['windup', -0.3], ['reach', -0.02, -0.08, -34], { e: 'slowdown', front: 'a' }],
  [230, ['reach', -0.18, 0, 22], ['reach', -0.02, -0.08, -40], { fx: 'hit' }],
  [200, ['grip', -0.22, 0, -4], ['folded', -0.06, 0.2, -12, -1], { e: 'slowdown' }],
  [170, ['armsup', -0.3, 0, -20], ['upsidedown', -0.24, 0.66, -30], { e: 'steady', fx: 'whoosh' }],
  [140, ['armsup', -0.4, -0.04, -42], ['upsidedown', -0.74, 0.62, 14], { e: 'steady' }],
  [140, ['kneel', -0.42, 0, -20], air('onback', -1.14, 0.42, 30), { e: 'steady' }],
  [100, ['kneel', -0.42, 0, 0, -1], ['onback', -1.28], { e: 'speedup', fx: 'slam' }],
  ...settle(['kneel', -0.42, 0, 0, -1], -1.28),
]);

/* ---------- Slams: put down flat on his back in front. ---------- */
/** One arm between the legs and one over the shoulder, turned upside down across the chest, then down. */
const bodySlam = () => keys([
  ...tieUp(),
  [180, ['kneel', -0.2, 0, 10], ['stand', 0, 0, 0], { e: 'slowdown', fx: 'hit', front: 'd' }],
  [1, ['kneel', -0.2, 0, 10], UPRIGHT],
  [130, ['reach', -0.22], air('onback', 0, 0.62, -40), { e: 'speedup' }],
  [170, ['grip', -0.24, 0, -8], ['upsidedown', -0.02, 0.2, -42], { e: 'slowdown', fx: 'whoosh' }],
  [220, ['grip', -0.24, 0, -10], ['upsidedown', -0.04, 0.23, -46], { fx: 'crowd' }],
  [110, ['grip', -0.22, 0, 2], ['upsidedown', 0.14, 0.14, -66], { e: 'speedup' }],
  [1, ['reach', -0.18, 0, 14], air('onback', 0.42, 0.42, 26)],
  [100, ['reach', -0.14, 0, 22], ['onback', 0.54], { e: 'speedup', fx: 'slam', front: 'a' }],
  ...settle(['reach', -0.16, 0, 14], 0.54),
  [180, ['stand', -0.3], ['onback', 0.54]],
]);
/** Carried across the front, face up, and dropped as the attacker goes down to a knee beside him. */
const sidewalkSlam = () => keys([
  ...walkIn(0.46),
  [170, ['reach', -0.3], ['step1', -0.04], { e: 'slowdown', fx: 'hit' }],
  [150, ['kneel', -0.16, 0, 6], ['stand', -0.04, 0, 0], { front: 'd' }],
  [1, ['kneel', -0.16, 0, 6], UPRIGHT],
  [220, ['grip', -0.2, 0, -10], air('onback', -0.02, 0.72, 4), { e: 'slowdown', fx: 'whoosh' }],
  [200, ['grip', -0.2, 0, -12], air('onback', -0.04, 0.82, -4), { fx: 'crowd' }],
  [190, ['kneel', -0.16, 0, 10], ['onback', 0.3], { e: 'speedup', fx: 'slam', front: 'a' }],
  ...settle(['kneel', -0.16, 0, 6], 0.3),
  [200, ['kneel', -0.2], ['onback', 0.3]],
]);
/** Gorilla press: up to the chest, locked out flat overhead, pumped, thrown down. */
const press = (pumps: number, hang: number) => keys([
  ...tieUp(),
  [170, ['kneel', -0.18, 0, 12], FOE, { e: 'slowdown', fx: 'hit', front: 'd' }],
  [1, ['kneel', -0.18, 0, 12], UPRIGHT],
  [180, ['grip', -0.2, 0, -6], air('onback', -0.1, 0.72, -6), { e: 'speedup', fx: 'whoosh' }],
  [180, ['armsup', -0.16], ['folded', -0.14, 0.76, 0, -1], { e: 'slowdown', front: 'a' }],
  ...Array.from({ length: pumps }, (): Step[] => [
    [120, ['armsup', -0.16, -0.05], ['folded', -0.14, 0.62, 0, -1]],
    [130, ['armsup', -0.16], ['folded', -0.14, 0.78, 0, -1]],
  ]).flat(),
  [hang, ['armsup', -0.16], ['folded', -0.14, 0.76, 0, -1], { fx: 'crowd' }],
  [110, ['armsup', -0.22, 0, 8], ['folded', 0.14, 0.78, 14, -1], { e: 'speedup' }],
  [1, ['swing', -0.24, 0, 8], air('onback', 0.42, 0.9, 12)],
  [180, ['reach', -0.24, 0, 8], ['onback', 0.62], { e: 'speedup', fx: 'slam' }],
  ...settle(['stand', -0.34], 0.62),
]);
/** He is caught coming in, swung right round the attacker's body and slammed as both go down. */
const tiltAWhirl = () => keys([
  [0, ['stand', -0.3], ['run', 0.75]],
  [230, ['reach', -0.24], ['run', 0.08], { e: 'steady' }],
  [110, ['grip', -0.2], air('onback', 0.14, 0.6, -20), { e: 'steady', fx: 'whoosh', front: 'd' }],
  [130, ['grip', -0.2, 0, -8], ['upsidedown', 0.04, 0.38, -50], { e: 'steady' }],
  [120, ['grip', -0.2, 0, 0, -1], ['upsidedown', -0.4, 0.62, 0], { e: 'steady', front: 'a' }],
  [120, ['grip', -0.2, 0, 8, -1], air('onback', -0.42, 0.92, 30, -1), { e: 'steady' }],
  [120, ['grip', -0.2], air('onback', 0.06, 0.86, -8), { e: 'steady', fx: 'whoosh', front: 'd' }],
  [150, ['kneel', -0.16, 0, 14], ['onback', 0.34], { e: 'speedup', fx: 'slam', front: 'a' }],
  ...settle(['kneel', -0.14, 0, 6], 0.34),
  [200, ['kneel', -0.18], ['onback', 0.34]],
]);
/** He charges in, is scooped at the thighs, spun half round and planted, the attacker on top of him. */
const spinebuster = () => keys([
  [0, ['stand', -0.45], ['run', 0.8]],
  [260, ['kneel', -0.28, 0, 16], ['run', 0.02], { e: 'steady' }],
  [100, ['reach', -0.16, 0, 20], ['stand', -0.04, 0.04, -20], { e: 'steady', fx: 'hit', front: 'a' }],
  [160, ['grip', -0.14, 0, -6], ['sit', -0.04, 0.4, 0], { e: 'slowdown', fx: 'whoosh' }],
  [130, ['grip', -0.04, 0, -8, -1], ['sit', -0.14, 0.46, 4, -1], { e: 'steady' }],
  [120, ['grip', 0, 0, -4, -1], ['sit', -0.22, 0.42, 8, -1]],
  [150, ['kneel', -0.1, 0, -20, -1], ['onback', -0.56, 0, 0, -1], { e: 'speedup', fx: 'slam' }],
  ...settle(['kneel', -0.1, 0, -16, -1], -0.56, -1),
  [300, ['kneel', -0.1, 0, -6, -1], ['onback', -0.56, 0, 0, -1], { fx: 'crowd' }],
]);

/* ---------- Head drops. ---------- */
/** Falls straight back with the facelock; his head hits first and his legs stand up before they drop. */
const ddt = () => keys([
  ...faceLock(),
  [220, ['headlock', -0.28, 0, -6], ['reach', -0.04, -0.06, -34], { fx: 'crowd' }],
  [100, ['headlock', -0.4, -0.04, -36], ['reach', -0.14, -0.06, -58], { e: 'speedup' }],
  [1, air('onback', -0.52, 0.38, 46), ['reach', -0.14, -0.06, -58]],
  [110, ['onback', -0.66], ['upsidedown', -0.2, -0.1, -20], { e: 'speedup', fx: 'slam' }],
  [190, ['onback', -0.66], ['upsidedown', -0.2, -0.08, -6], { e: 'slowdown' }],
  [110, ['onback', -0.66], ['upsidedown', -0.1, -0.06, 34], { e: 'speedup' }],
  [1, ['onback', -0.66], air('onback', 0.12, 0.4, -40, -1)],
  [120, ['onback', -0.66], ['onback', 0.34, 0, 0, -1], { e: 'speedup', fx: 'slam' }],
  [300, ['onback', -0.66], ['onback', 0.34, 0, 0, -1]],
]);
/** Swings round him with the head trapped, then drops and snaps the back of his neck down. */
const neckbreaker = () => keys([
  ...faceLock(),
  [130, ['headlock', -0.1, 0.12, 0, -1], ['reach', -0.02, 0, -26], { fx: 'whoosh', front: 'a' }],
  [130, ['headlock', 0.2, 0.3, 12, -1], ['hurt', 0, 0, -4, -1], { e: 'steady', front: 'd' }],
  [130, ['headlock', -0.02, 0.2, 4], ['hurt', -0.02, 0, 16], { e: 'steady', front: 'a' }],
  [140, ['headlock', -0.24, 0.04, 0, -1], ['hurt', 0.02, 0, 26], { e: 'steady' }],
  [110, ['sit', -0.32, 0.12, -14, -1], air('onback', 0.24, 0.6, -40), { e: 'speedup' }],
  [120, ['sit', -0.34, 0, 0, -1], ['onback', 0.3], { e: 'speedup', fx: 'slam' }],
  ...settle(['sit', -0.34, 0, 0, -1], 0.3),
  [220, ['sit', -0.34, 0, 0, -1], ['onback', 0.3]],
]);
/** RKO: turns, leaps with the head over his shoulder and lands on his back, spiking him on his face. */
const cutter = () => keys([
  ...walkIn(0.42),
  [140, ['backturned', -0.26], ['stand', 0, 0, -4]],
  [130, ['headlock', -0.18, 0, 6, -1], ['reach', 0, 0, -16], { fx: 'hit', front: 'a' }],
  [180, ['headlock', -0.28, 0.42, 34, -1], ['reach', -0.02, 0.06, -26], { e: 'slowdown', fx: 'whoosh' }],
  [90, air('onback', -0.6, 0.72, -26, -1), air('onbelly', -0.08, 0.66, -30), { e: 'steady' }],
  [130, ['onback', -0.72, 0, 0, -1], air('onbelly', -0.08, 0.34, -36), { e: 'speedup', fx: 'slam' }],
  [100, ['onback', -0.72, 0, 0, -1], air('onbelly', 0.04, 0.42, -16), { e: 'slowdown' }],
  [110, ['onback', -0.72, 0, 0, -1], air('onback', 0.3, 0.46, -16, -1), { e: 'steady' }],
  [130, ['onback', -0.72, 0, 0, -1], ['onback', 0.5, 0, 0, -1], { e: 'speedup', fx: 'slam' }],
  [320, ['kneel', -0.6, 0, 0, -1], ['onback', 0.5, 0, 0, -1]],
]);
/** Stunner: turns his back, takes the jaw on his shoulder and sits; he springs up and falls backwards. */
const stunner = () => keys([
  ...walkIn(0.42),
  [130, ['kick', -0.38, 0, -6], ['reach', 0.04, 0, -10], { e: 'speedup', fx: 'hit' }],
  [130, ['backturned', -0.24], ['reach', 0, 0, -18]],
  [150, ['headlock', -0.2, 0, 6, -1], ['reach', -0.02, 0, -26], { front: 'a', fx: 'crowd' }],
  [130, ['sit', -0.2, -0.02, 0, -1], ['kneel', 0.02, 0, -24], { e: 'speedup', fx: 'slam' }],
  [150, ['sit', -0.22, 0, 0, -1], ['hurt', 0.12, 0.3, 22], { e: 'slowdown' }],
  [150, ['sit', -0.22, 0, 0, -1], air('onback', 0.46, 0.55, -36), { e: 'steady' }],
  [160, ['sit', -0.22, 0, 0, -1], ['onback', 0.66], { e: 'speedup', fx: 'slam' }],
  ...settle(['sit', -0.22, 0, 0, -1], 0.66),
]);
/** Leaps onto his shoulders, throws himself backwards and somersaults him over onto his back. */
const rana = () => keys([
  ...walkIn(0.66),
  [110, ['kneel', -0.52], FOE],
  [180, ['sit', -0.06, 0.66, 0], ['stand', 0, 0, 4], { e: 'slowdown', fx: 'hit', front: 'a' }],
  [100, ['sit', -0.04, 0.6, -16], ['stand', 0, 0, 8]],
  [130, air('onback', -0.22, 0.66, -50), ['stand', -0.08, 0.04, -36], { e: 'steady', fx: 'whoosh' }],
  [120, air('onback', -0.34, 0.36, -36), ['stand', -0.36, 0.34, -105], { e: 'steady', front: 'd' }],
  [110, air('onback', -0.38, 0.1, -12), ['upsidedown', -0.76, 0.22, 14], { e: 'steady' }],
  [120, ['kneel', -0.3, 0, 0, -1], ['onback', -1], { e: 'speedup', fx: 'slam', front: 'a' }],
  ...settle(['kneel', -0.42, 0, 0, -1], -1),
  [200, ['kneel', -0.46, 0, 0, -1], ['onback', -1]],
]);

/* ---------- Powerbombs: head between the thighs, up onto the shoulders, down on the back. ---------- */
const hoist = (seat: number): Step[] => [
  ...tieUp(),
  [130, ['kick', -0.36, 0, -4], ['reach', 0.02, 0, -16], { e: 'speedup', fx: 'hit' }],
  [180, ['grip', -0.2, 0, 8], ['reach', -0.08, -0.12, -52], { front: 'a' }],
  [160, ['kneel', -0.2, 0, 8], ['reach', -0.08, -0.12, -58]],
  [180, ['grip', -0.22, 0, -8], ['folded', -0.04, 0.3, 34], { fx: 'whoosh', front: 'd' }],
  // his arms go up as the man leaves the mat, so the man never climbs past empty hands
  [60, ['armsup', -0.2, 0, -2], ['sit', -0.04, 0.46, 8]],
  [130, ['armsup', -0.2, 0, -4], ['sit', -0.04, seat, 0]],
];
/** Sits out: he lands seated-side down with the attacker folded forward over him. */
const powerbomb = () => keys([
  ...hoist(0.8),
  [180, ['armsup', -0.2, 0, -6], ['sit', -0.06, 0.82, -4], { fx: 'crowd' }],
  [100, ['grip', -0.2, 0, 4], ['sit', 0.04, 0.62, 16], { e: 'speedup' }],
  [120, ['reach', -0.14, 0, 16], air('onback', 0.4, 0.36, 24), { e: 'speedup', front: 'a' }],
  [70, ['reach', -0.1, 0, 26], ['onback', 0.48], { e: 'speedup', fx: 'slam' }],
  ...settle(['reach', -0.1, 0, 22], 0.48),
  [260, ['stand', -0.3], ['onback', 0.48]],
]);
/** Sit-out powerbomb: both hit the mat at once and he stays there for the count. */
const sitOutBomb = () => keys([
  ...hoist(0.8),
  [200, ['armsup', -0.2, 0, -6], ['sit', -0.06, 0.82, -4], { fx: 'crowd' }],
  [130, ['grip', -0.22, 0, 2], ['sit', 0.04, 0.6, 16], { e: 'speedup' }],
  [110, ['sit', -0.26, 0, 4], air('onback', 0.4, 0.34, 20), { e: 'speedup', front: 'a' }],
  [70, ['sit', -0.24, 0, 8], ['onback', 0.46], { e: 'speedup', fx: 'slam' }],
  ...settle(['sit', -0.24, 0, 10], 0.46),
  [300, ['sit', -0.24, 0, 10], ['onback', 0.46], { fx: 'crowd' }],
]);
/** Last Ride: pushed up to the full stretch of the arms and thrown down from there. */
const highBomb = () => keys([
  ...hoist(0.8),
  [150, ['armsup', -0.2, -0.05], ['sit', -0.04, 0.74, 4]],
  [190, ['armsup', -0.2, 0.04], ['sit', -0.06, 1.1, -6], { e: 'slowdown', fx: 'whoosh' }],
  [160, ['armsup', -0.2, 0.04, -6], ['sit', -0.06, 1.12, -8], { fx: 'crowd' }],
  [120, ['swing', -0.2, 0, 6], ['sit', 0.14, 0.86, 34], { e: 'speedup' }],
  [120, ['reach', -0.14, 0, 18], air('onback', 0.52, 0.42, 26), { e: 'speedup', front: 'a' }],
  [70, ['reach', -0.1, 0, 26], ['onback', 0.62], { e: 'speedup', fx: 'slam' }],
  ...settle(['reach', -0.1, 0, 20], 0.62),
]);

/* ---------- Piledrivers: held upside down in front, head between the knees. ---------- */
const invert = (): Step[] => [
  ...tieUp(),
  [180, ['kneel', -0.18, 0, 10], ['reach', -0.04, -0.06, -30], { e: 'slowdown', front: 'a' }],
  [180, ['grip', -0.22, 0, -6], ['folded', 0, 0.34, -30, -1], { e: 'slowdown', fx: 'whoosh' }],
  [200, ['grip', -0.22, 0, -8], ['upsidedown', -0.02, 0.2, 0], { e: 'slowdown' }],
  [340, ['grip', -0.22, 0, -8], ['upsidedown', -0.02, 0.24, 0], { fx: 'crowd' }],
];
/** Sit-out piledriver. */
const driver = () => keys([
  ...invert(),
  [130, ['sit', -0.22], ['upsidedown', 0.04, -0.12, 0], { e: 'speedup', fx: 'slam' }],
  [220, ['sit', -0.22], ['upsidedown', 0.05, -0.09, 4], { e: 'slowdown' }],
  [130, ['sit', -0.24], ['upsidedown', 0.2, -0.08, 46], { e: 'speedup' }],
  [1, ['sit', -0.24], air('onback', 0.42, 0.36, -36, -1)],
  [120, ['sit', -0.26], ['onback', 0.62, 0, 0, -1], { e: 'speedup' }],
  [300, ['sit', -0.26], ['onback', 0.62, 0, 0, -1]],
]);
/** Tombstone: drops to both knees, lets him topple back and folds over him for the pin. */
const tombstone = () => keys([
  ...invert(),
  [130, ['kneel', -0.22, 0, 4], ['upsidedown', 0.02, -0.11, 0], { e: 'speedup', fx: 'slam' }],
  [240, ['kneel', -0.22], ['upsidedown', 0.03, -0.09, 3], { e: 'slowdown' }],
  [140, ['kneel', -0.22], ['upsidedown', 0.18, -0.08, 46], { e: 'speedup' }],
  [1, ['kneel', -0.22], air('onback', 0.4, 0.36, -36, -1)],
  [120, ['kneel', -0.24], ['onback', 0.56, 0, 0, -1], { e: 'speedup', fx: 'slam' }],
  [260, ['kneel', -0.02, 0, 26], ['onback', 0.56, 0, 0, -1], { fx: 'crowd' }],
  [260, ['kneel', -0.02, 0, 26], ['onback', 0.56, 0, 0, -1]],
]);

/* ---------- He is on the top rope and the attacker is on the mat. x is measured from the far rope. ---------- */
const rope = (p: PoseName, x: number, y = 0, r = 0, f: 1 | -1 = 1): Body => [p, x, y, r, f, { at: 'farRope' }];
const PERCHED = rope('armsup', 0, 0.62);
/** A two-handed shove to the chest tips him off his perch and he crashes down to the mat. */
const shoveOff = () => keys([
  [0, ['run', START], PERCHED],
  [320, rope('reach', -0.42), PERCHED, { e: 'steady' }],
  [130, rope('windup', -0.46, 0, -8), rope('armsup', 0, 0.64, 0), { e: 'slowdown' }],
  [90, rope('clothesline', -0.3, 0.12, 8), rope('hurt', 0.06, 0.62, 24), { e: 'speedup', fx: 'hit' }],
  [160, rope('clothesline', -0.5, 0, 4), rope('hurt', 0.24, 0.7, 62), { e: 'slowdown', fx: 'whoosh' }],
  [210, rope('stand', -0.95), rope('upsidedown', 0.1, 0.18, -46), { e: 'speedup' }],
  [130, rope('stand', -0.95), rope('onbelly', -0.12), { e: 'speedup', fx: 'slam' }],
  [80, rope('stand', -0.95), rope('onbelly', -0.12, 0.06), { e: 'slowdown' }],
  [90, rope('stand', -0.95), rope('onbelly', -0.12), { e: 'speedup' }],
  [280, rope('flex', -0.95), rope('onbelly', -0.12), { fx: 'crowd' }],
]);
/** Superplex: climbs to him, hooks the head, stands him straight up and falls back off the ropes. */
const superplex = () => keys([
  [0, ['run', START], rope('sit', 0, 0.62)],
  [300, rope('reach', -0.36), rope('sit', 0, 0.62), { e: 'steady' }],
  [120, rope('punch', -0.36), rope('hurt', 0, 0.62, 12), { e: 'speedup', fx: 'hit' }],
  [200, rope('kneel', -0.32, 0.34), rope('sit', 0, 0.62), { front: 'a' }],
  [200, rope('headlock', -0.26, 0.46), rope('reach', -0.02, 0.56, -30), { fx: 'hit' }],
  [260, rope('armsup', -0.28, 0.48, -6), rope('upsidedown', -0.24, 1.2, 0), { e: 'slowdown', fx: 'whoosh' }],
  [280, rope('armsup', -0.3, 0.48, -10), rope('upsidedown', -0.26, 1.22, -5), { fx: 'crowd' }],
  [160, rope('armsup', -0.56, 0.4, -40), rope('upsidedown', -0.92, 1, -42), { e: 'speedup' }],
  [120, rope('armsup', -0.82, 0.08, -70), rope('upsidedown', -1.42, 0.4, -76), { e: 'steady' }],
  [1, rope('onback', -0.9, 0.12), rope('onback', -1.56, 0.14)],
  [90, rope('onback', -0.9), rope('onback', -1.6), { e: 'speedup', fx: 'slam' }],
  [100, rope('onback', -0.9, 0.12), rope('onback', -1.6, 0.14), { e: 'slowdown' }],
  [110, rope('onback', -0.9), rope('onback', -1.6), { e: 'speedup' }],
  [300, rope('onback', -0.9), rope('onback', -1.6)],
]);

export const REAL_SLAMS: Record<string, MoveKey[]> = {
  snap_suplex: snapSuplex(),
  northern_lights: northernLights(),
  fisherman_buster: fishermanBuster(),
  cyclone_suplex: cycloneSuplex(),
  belly_to_belly: bellyToBelly(),
  exploder_suplex: exploder(),
  gutwrench_throw: gutwrench(),
  sidewalk_slam: sidewalkSlam(),
  body_slam: bodySlam(),
  anvil_press_slam: press(0, 320),
  titan_pile_slam: press(2, 120),
  solar_flare_slam: press(1, 260),
  tilt_a_whirl_slam: tiltAWhirl(),
  iron_spinebuster: spinebuster(),
  foundry_buster: spinebuster(),
  ddt_spike: ddt(),
  tornado_neckbreaker: neckbreaker(),
  apex_cutter: cutter(),
  crown_breaker: stunner(),
  volt_hurricanrana: rana(),
  blaze_powerbomb: powerbomb(),
  meteor_powerbomb: sitOutBomb(),
  gravity_bomb: highBomb(),
  avalanche_driver: driver(),
  iron_coffin: tombstone(),
  shove_him_off: shoveOff(),
  superplex: superplex(),
};
