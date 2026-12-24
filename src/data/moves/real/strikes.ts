/** Moves reworked from footage of the real thing: strikes, running attacks and weapon swings. */
import type { BodyKey, Ease, Fx, MoveKey, PoseName } from '../format';

type Extra = { at?: BodyKey['at']; arc?: number };
type Body = readonly [p: PoseName, x: number, y?: number, r?: number, f?: 1 | -1, extra?: Extra];
type Opts = { e?: Ease; fx?: Fx; front?: 'a' | 'd'; w?: number };
/** Time since the key before, the attacker, the opponent. */
type Step = readonly [ms: number, a: Body, d: Body, opts?: Opts];

/** Poses that stand on the mat. Leaning one dips a boot under it, so it is raised to match. */
const UPRIGHT = new Set<PoseName>(['stand', 'step1', 'step2', 'punch', 'windup', 'swing', 'grip', 'reach', 'clothesline', 'kick', 'hurt', 'armsup']);
const body = ([p, x, y = 0, r = 0, f = 1, extra]: Body): BodyKey => {
  const planted = y === 0 && Math.abs(r) <= 36 && UPRIGHT.has(p);
  return { p, x, y: planted ? Math.round(Math.sin((Math.abs(r) * Math.PI) / 180) * 180) / 1000 : y, r, f, ...extra };
};

/** A struck man stands there a beat before he reels, or he seems to dodge into the blow. */
const FLINCH_MS = 45;
const flinch = (steps: readonly Step[]): Step[] =>
  steps.flatMap((step): Step[] => {
    const [ms, a, d, o] = step;
    if (o?.fx !== 'hit' || d[0] !== 'hurt') return [step];
    const [, x, y = 0, r = 0, f = 1, extra] = d;
    return [[ms, a, ['stand', x / 2, y / 2, r / 4, f, extra], o], [FLINCH_MS, a, d, { e: 'speedup', w: o.w }]];
  });

function keys(steps: readonly Step[]): MoveKey[] {
  let t = 0;
  return flinch(steps).map(([ms, a, d, o = {}]) => {
    t += ms;
    return { t, a: body(a), d: body(d), e: o.e ?? 'smooth', ...(o.fx && { fx: o.fx }), ...(o.front && { front: o.front }), ...(o.w !== undefined && { w: o.w }) };
  });
}

const START = -1.25;
const FOE: Body = ['stand', 0];
/** How far a lying body sits below the middle of its cell, which is the point a pose turns about. */
const LYING_DROP = 0.4;
/** A lying pose in mid-air, placed by the middle of the body: `cx` along the mat, `cy` above it. */
const airborne = (p: PoseName, cx: number, cy: number, r = 0, f: 1 | -1 = 1): Body => {
  const rad = (r * Math.PI) / 180;
  return [p, cx + LYING_DROP * Math.sin(rad), cy - 0.5 + LYING_DROP * Math.cos(rad), r, f];
};

const walkIn = (gap: number, d: Body = FOE): Step[] => [
  [0, ['walk', START], d],
  [260, ['stand', -gap], d, { e: 'slowdown' }],
];
/** Back off the near rope and come forward. */
const runUp = (): Step[] => [
  [0, ['run', START, 0, 0, -1], FOE],
  [300, ['hurt', 0, 0, -8, -1, { at: 'nearRope' }], FOE, { e: 'steady', fx: 'rope' }],
  [100, ['run', 0.05, 0, 0, 1, { at: 'nearRope' }], FOE, { e: 'slowdown' }],
];

/** Falls backwards and lands flat, head away from the attacker. */
const fall = (a1: Body, a2: Body, x = 0.62): Step[] => [
  [100, a1, ['hurt', x * 0.45, 0.05, 36], { e: 'slowdown' }],
  [1, a1, airborne('onback', x * 0.5, 0.5, -54)],
  [140, a2, ['onback', x], { e: 'speedup', fx: 'slam' }],
  [80, a2, ['onback', x, 0.05], { e: 'slowdown' }],
  [80, a2, ['onback', x], { e: 'speedup' }],
  [260, a2, ['onback', x]],
];
/** Crumples: to his knees, then onto his face. */
const crumple = (a1: Body, a2: Body, x = 0.08): Step[] => [
  [200, a1, ['kneel', x], { e: 'speedup' }],
  [220, a2, ['kneel', x, 0, -8]],
  [140, a2, ['onbelly', x - 0.1, 0], { e: 'speedup', fx: 'slam' }],
  [280, a2, ['onbelly', x - 0.1, 0]],
];
/** Rocked but still on his feet. */
const stagger = (a: Body, x = 0.16): Step[] => [
  [140, a, ['hurt', x, 0, 12], { e: 'slowdown' }],
  [160, ['stand', a[1]], ['grip', x, 0, -6]],
  [170, ['stand', a[1]], ['stand', 0.04]],
];
/** Hit so hard he spins round and is left with his back to the attacker. */
const spunRound = (a: Body, x = 0.14): Step[] => [
  [140, a, ['hurt', x, 0, 14], { e: 'slowdown' }],
  [120, ['stand', a[1]], ['stand', x, 0, 6, -1]],
  [130, ['stand', a[1]], ['backturned', x - 0.04, 0, 4, -1]],
  [200, ['stand', a[1]], ['backturned', 0.04, 0, 0, -1]],
];

/* ---------- Strikes ---------- */

/** Stepping jabs: the head snaps back on each, the third one is wound up. */
const jabs = () => keys([
  ...walkIn(0.66),
  [90, ['punch', -0.46, 0, 4], ['hurt', 0.03, 0, 6], { e: 'speedup', fx: 'hit' }],
  [90, ['windup', -0.56], ['stand', 0.04, 0, 3]],
  [90, ['punch', -0.42, 0, 4], ['hurt', 0.07, 0, 9], { e: 'speedup', fx: 'hit' }],
  [170, ['windup', -0.62, 0, -10], ['grip', 0.08]],
  [90, ['punch', -0.33, 0, 12], ['hurt', 0.12, 0, 16], { e: 'speedup', fx: 'hit' }],
  ...stagger(['punch', -0.33, 0, 10], 0.22),
]);

/** Arm drawn back across his own chest, then whipped flat across the other man's. */
const chop = () => keys([
  ...walkIn(0.56),
  [260, ['windup', -0.66, 0, -14], ['flex', 0, 0, 4], { e: 'slowdown', fx: 'crowd' }],
  [80, ['clothesline', -0.37, -0.03, 14], ['hurt', 0.05, 0, 14], { e: 'speedup', fx: 'hit' }],
  [200, ['clothesline', -0.34, -0.03, 18], ['hurt', 0.1, 0, 22], { e: 'slowdown' }],
  [220, ['clothesline', -0.4, 0, 6], ['grip', 0.16, 0, -18]],
  [180, ['stand', -0.5], ['grip', 0.12, 0, -10]],
  [170, ['stand', -0.5], ['stand', 0.04]],
]);

/** Forearm driven across the jaw with the body behind it. */
const heavyForearm = () => keys([
  ...walkIn(0.56),
  [230, ['windup', -0.62, 0, -14], FOE, { e: 'slowdown' }],
  [90, ['swing', -0.3, 0.04, 6], ['hurt', 0.05, 0, 16], { e: 'speedup', fx: 'hit' }],
  [120, ['swing', -0.22, 0, 16], ['hurt', 0.14, 0, 22], { e: 'slowdown' }],
  ...spunRound(['swing', -0.24, 0, 8], 0.2),
]);

/** Elbow cocked high, stepped through short and close. */
const elbowSmash = () => keys([
  ...walkIn(0.5),
  [220, ['windup', -0.55, 0, -18], FOE, { e: 'slowdown' }],
  [90, ['windup', -0.22, 0.05, 20], ['hurt', 0.06, 0, 18], { e: 'speedup', fx: 'hit' }],
  [180, ['windup', -0.18, 0.02, 24], ['hurt', 0.16, 0, 24], { e: 'slowdown' }],
  ...stagger(['stand', -0.42], 0.24),
]);

/** Takes him by the head, rears right back, drives the forehead in; both heads bounce. */
const headbutt = () => keys([
  ...walkIn(0.42),
  [150, ['grip', -0.33], ['stand', 0]],
  [250, ['grip', -0.37, 0, -24], ['grip', -0.02, 0, -4], { e: 'slowdown' }],
  [70, ['grip', -0.2, 0, 24], ['hurt', 0.04, 0, 12], { e: 'speedup', fx: 'hit' }],
  [130, ['grip', -0.3, 0, -6], ['hurt', 0.14, 0, 22], { e: 'slowdown' }],
  [200, ['hurt', -0.42, 0, -6], ['hurt', 0.18, 0, 14]],
  [180, ['stand', -0.5], ['grip', 0.12, 0, -10]],
  [160, ['stand', -0.5], ['stand', 0.04]],
]);

/** Dips, then drives the forearm up under the chin and lifts him onto his toes. */
const uppercut = () => keys([
  ...walkIn(0.52),
  [220, ['kneel', -0.42, 0, 8], FOE, { e: 'slowdown' }],
  [80, ['grip', -0.25, 0.06, -6], ['hurt', 0.02, 0.06, 12], { e: 'speedup', fx: 'hit' }],
  [140, ['grip', -0.22, 0.16, -20], ['hurt', 0.08, 0.2, 26], { e: 'slowdown' }],
  [150, ['grip', -0.28, 0, -4], ['hurt', 0.16, 0, 18], { e: 'speedup' }],
  ...spunRound(['stand', -0.45], 0.2),
]);

/** Turns his back on him, keeps turning, and the arm comes round with the spin. */
const spinFist = () => keys([
  ...walkIn(0.7),
  [120, ['stand', -0.62, 0, 0, -1], FOE],
  [120, ['backturned', -0.52], FOE],
  [90, ['clothesline', -0.5, 0, -8, -1], FOE, { fx: 'whoosh' }],
  [80, ['clothesline', -0.37, 0, 6], ['hurt', 0.06, 0, 16], { e: 'speedup', fx: 'hit' }],
  [110, ['clothesline', -0.3, 0, 14], ['hurt', 0.12, 0, 20], { e: 'slowdown' }],
  ...spunRound(['clothesline', -0.34, 0, 6], 0.2),
]);

/** Plants, swings the shin into the ribs, and he folds over it. */
const bodyKick = () => keys([
  ...walkIn(0.7),
  [170, ['windup', -0.62, 0, -8], FOE, { e: 'slowdown' }],
  [90, ['kick', -0.42, 0, 12], ['stand', 0.03, 0, -4], { e: 'speedup', fx: 'hit' }],
  [70, ['kick', -0.4, 0, 12], ['grip', 0.08, 0, -14], { e: 'speedup' }],
  [160, ['kick', -0.42, 0, 8], ['grip', 0.14, 0, -24], { e: 'slowdown' }],
  [200, ['stand', -0.52], ['grip', 0.14, 0, -26]],
  [200, ['stand', -0.52], ['grip', 0.1, 0, -18]],
  [180, ['stand', -0.52], ['stand', 0.04]],
]);

/** A huge looping right that turns him off his feet. */
const haymaker = () => keys([
  ...walkIn(0.72),
  [200, ['windup', -0.82, 0, -14], FOE, { e: 'slowdown' }],
  [200, ['windup', -0.9, 0, -24], FOE, { e: 'slowdown' }],
  [90, ['punch', -0.38, 0.13, 8], ['hurt', 0.06, 0, 20], { e: 'speedup', fx: 'hit' }],
  ...fall(['punch', -0.24, 0, 20], ['stand', -0.34]),
]);

/** He comes on and runs his face into the sole of a straight leg. */
const bigBoot = () => keys([
  ...walkIn(0.95),
  [220, ['step1', -0.74], ['step1', -0.1], { e: 'steady' }],
  [100, ['kick', -0.72, 0.02, -24], ['step2', -0.14], { e: 'speedup' }],
  [70, ['kick', -0.49, 0.02, -28], ['hurt', -0.08, 0, 10], { e: 'speedup', fx: 'hit' }],
  [160, ['kick', -0.45, 0.02, -26], ['hurt', 0.12, 0.04, 28], { e: 'slowdown' }],
  ...fall(['kick', -0.46, 0, -16], ['stand', -0.5]),
]);

/** Side step, a slap of the thigh, and the boot snaps up under the chin. */
const superkick = () => keys([
  ...walkIn(0.8),
  [130, ['step2', -0.7], FOE],
  [190, ['windup', -0.72, 0, -12], FOE, { e: 'slowdown', fx: 'crowd' }],
  [80, ['kick', -0.41, 0.08, -34], ['hurt', 0.04, 0.03, 18], { e: 'speedup', fx: 'hit' }],
  [180, ['kick', -0.39, 0.08, -36], ['hurt', 0.16, 0.12, 34], { e: 'slowdown' }],
  ...fall(['kick', -0.43, 0, -14], ['stand', -0.56], 0.68),
]);

/** Spring, turn flat in the air, both boots to the chest, and land face down. */
const dropkickFlight = (from: number): Step[] => [
  [110, ['kneel', from, 0, 6], FOE],
  // straight up with the knees tucked, then both legs snap out level; he only ever travels forwards
  [130, ['sit', from + 0.1, 0.48, -12], FOE, { e: 'slowdown', fx: 'whoosh' }],
  [90, airborne('onback', -0.66, 0.74, -10), ['hurt', 0.05, 0, 14], { e: 'speedup', fx: 'hit' }],
  [100, airborne('onback', -0.68, 0.68, -16), ['hurt', 0.3, 0.08, 36], { e: 'slowdown' }],
  [1, airborne('onbelly', -0.76, 0.46, 14, -1), airborne('onback', 0.36, 0.52, -54)],
  [150, ['onbelly', -0.82, 0, 0, -1], ['onback', 0.72], { e: 'speedup', fx: 'slam' }],
  [90, ['onbelly', -0.82, 0.05, 0, -1], ['onback', 0.72, 0.05], { e: 'slowdown' }],
  [160, ['onbelly', -0.82, 0, 0, -1], ['onback', 0.72], { e: 'speedup' }],
  [180, ['bellypulled', -0.84], ['onback', 0.72]],
  [200, ['kneel', -0.8], ['onback', 0.72]],
];
const dropkick = () => keys([...walkIn(0.9), ...dropkickFlight(-0.86)]);

/** He catches the kicking foot; the other leg comes over into the back of his head. */
const enzuigiri = () => keys([
  ...walkIn(0.7),
  [150, ['windup', -0.64, 0, -8], FOE],
  [110, ['kick', -0.55, 0, 10], ['grip', 0.02], { e: 'speedup' }],
  [260, ['kick', -0.55, 0, 8], ['grip', 0.02]],
  [130, ['kick', -0.4, 0.26, -36], ['grip', 0.02], { e: 'slowdown', fx: 'whoosh' }],
  [80, ['kick', -0.1, 0.24, -28], ['hurt', -0.02, 0, -14], { e: 'speedup', fx: 'hit', front: 'd' }],
  [110, ['kick', -0.08, 0.18, -12], ['reach', -0.04, 0, -30], { e: 'slowdown' }],
  [1, airborne('onbelly', -0.7, 0.55, -20), ['reach', -0.02, 0, -36]],
  [170, ['onbelly', -0.95], ['onbelly', 0.14, 0], { e: 'speedup', fx: 'slam', front: 'a' }],
  [260, ['onbelly', -0.95], ['onbelly', 0.14, 0]],
  [260, ['kneel', -0.85], ['onbelly', 0.14, 0]],
]);

/** A short kick up between the legs; he doubles over, sinks to his knees and pitches forward. */
const lowBlow = () => keys([
  ...walkIn(0.56),
  [200, ['kneel', -0.52, 0, -10], FOE, { e: 'slowdown' }],
  [90, ['kneel', -0.3, 0, 30], ['grip', 0.02, 0.07, -8], { e: 'speedup', fx: 'hit' }],
  [200, ['kneel', -0.3, 0, 32], ['grip', 0.02, 0, -20], { e: 'slowdown' }],
  [220, ['stand', -0.78], ['grip', 0.04, -0.04, -26]],
  [240, ['stand', -0.68], ['kneel', 0.04, 0, -8]],
  [240, ['stand', -0.72], ['kneel', 0, 0, -18]],
  [160, ['stand', -0.78], ['onbelly', -0.1, 0], { e: 'speedup', fx: 'slam' }],
  [280, ['stand', -0.78], ['onbelly', -0.1, 0]],
]);

/* ---------- Running ---------- */

/** Sent into the far ropes, he comes off them into the arm. */
const whip = () => keys([
  ...walkIn(0.44),
  [160, ['grip', -0.34], ['reach', 0]],
  [130, ['windup', -0.3, 0, -10], ['run', -0.05, 0, 0, -1]],
  [110, ['swing', -0.2, 0, 8], ['run', 0.25, 0, 0, -1], { e: 'speedup', fx: 'whoosh' }],
  [340, ['stand', -0.35], ['hurt', 0, 0, 10, 1, { at: 'farRope' }], { e: 'steady', fx: 'rope' }],
  [100, ['step1', -0.45], ['run', -0.06, 0, 0, 1, { at: 'farRope' }]],
  [250, ['step2', -0.2], ['run', 0.45, 0, 0, 1], { e: 'steady' }],
  [80, ['clothesline', -0.18, 0.04, 6], ['hurt', 0.2, 0, 24], { e: 'steady', fx: 'hit' }],
  [110, ['clothesline', -0.02, 0.02, 10], airborne('onback', 0.32, 0.55, -50), { e: 'slowdown' }],
  [120, ['clothesline', 0.05, 0, 14], airborne('onback', 0.46, 0.4, -16), { e: 'steady' }],
  [160, ['clothesline', 0.05, 0, 8], ['onback', 0.55], { e: 'speedup', fx: 'slam' }],
  [90, ['stand', -0.1], ['onback', 0.55, 0.06], { e: 'slowdown' }],
  [90, ['stand', -0.14], ['onback', 0.55], { e: 'speedup' }],
  [250, ['flex', -0.18], ['onback', 0.55]],
]);

/** Arm across the neck at full tilt: his feet go up and over, and the runner carries on past. */
const lariat = () => keys([
  ...runUp(),
  [300, ['run', -0.7], FOE, { e: 'steady' }],
  [80, ['clothesline', -0.38, 0.03, 8], ['hurt', 0.03, 0, 18], { e: 'steady', fx: 'hit' }],
  [110, ['clothesline', -0.04, 0.05, 14], airborne('onback', 0.14, 0.56, -52), { e: 'steady' }],
  [120, ['clothesline', 0.35, 0.02, 14], airborne('onback', 0.3, 0.42, -18), { e: 'steady' }],
  [180, ['clothesline', 1.0, 0, 8], ['onback', 0.5], { e: 'speedup', fx: 'slam' }],
  [100, ['step1', 1.3], ['onback', 0.5, 0.08], { e: 'slowdown' }],
  [100, ['stand', 1.45, 0, 0, -1], ['onback', 0.5], { e: 'speedup' }],
  [280, ['flex', 1.45, 0, 0, -1], ['onback', 0.5]],
]);

/** Winds it up first, then turns him a full somersault and goes down with the swing. */
const thunderLariat = () => keys([
  [0, ['walk', START], FOE],
  [220, ['armsup', -1.15], FOE, { fx: 'crowd' }],
  [180, ['windup', -1.15, 0, -14], FOE, { e: 'slowdown' }],
  [200, ['run', -0.75], FOE, { e: 'speedup' }],
  [80, ['clothesline', -0.38, 0.04, 10], ['hurt', 0.03, 0, 24], { e: 'steady', fx: 'hit' }],
  [110, ['clothesline', -0.1, 0.06, 18], airborne('onback', 0.26, 0.82, 0), { e: 'steady' }],
  [110, ['clothesline', 0.16, 0.03, 26], airborne('onback', 0.42, 1.0, 110), { e: 'steady' }],
  [110, ['clothesline', 0.3, 0, 30], airborne('onback', 0.55, 0.86, 230), { e: 'steady' }],
  [80, ['kneel', 0.1], airborne('onback', 0.63, 0.6, 305), { e: 'steady' }],
  [90, ['kneel', 0.04], airborne('onback', 0.66, 0.1, 360), { e: 'speedup', fx: 'slam' }],
  [1, ['kneel', 0.04], ['onback', 0.66]],
  [90, ['kneel', 0.04], ['onback', 0.66, 0.1], { e: 'slowdown' }],
  [100, ['kneel', 0.02], ['onback', 0.66], { e: 'speedup' }],
  [260, ['flex', -0.04], ['onback', 0.66]],
]);

const runningDropkick = () => keys([...runUp(), [280, ['run', -1.05], FOE, { e: 'steady' }], ...dropkickFlight(-0.95)]);

/** Leaps with the shoulder tucked in front and goes through his chest. */
const shoulderBlock = () => keys([
  ...runUp(),
  [280, ['run', -0.95], FOE, { e: 'steady' }],
  [90, ['kneel', -0.85, 0, 16], FOE],
  [130, ['headlock', -0.46, 0.14, 36], FOE, { e: 'slowdown', fx: 'whoosh' }],
  [70, ['headlock', -0.32, 0.12, 48], ['hurt', 0.05, 0, 18], { e: 'steady', fx: 'hit' }],
  [110, ['headlock', -0.06, 0.08, 54], ['hurt', 0.34, 0.12, 40], { e: 'steady' }],
  [1, ['headlock', -0.06, 0.08, 54], airborne('onback', 0.42, 0.55, -54)],
  [1, ['kneel', -0.06, 0, 30], airborne('onback', 0.42, 0.55, -54)],
  [150, ['kneel', 0.02, 0, 12], ['onback', 0.82], { e: 'speedup', fx: 'slam' }],
  [90, ['kneel', 0.04], ['onback', 0.82, 0.07], { e: 'slowdown' }],
  [100, ['stand', 0.04], ['onback', 0.82], { e: 'speedup' }],
  [280, ['flex', 0], ['onback', 0.82]],
]);

/** Low and bent, shoulder into the belly: he jackknifes, leaves his feet and is driven down under it. */
const spear = () => keys([
  ...runUp(),
  [240, ['run', -1.0, 0, 6], FOE, { e: 'steady' }],
  [120, ['grip', -0.62, 0.05, 34], FOE, { e: 'steady', fx: 'whoosh' }],
  [70, airborne('onbelly', -0.52, 0.45, 8), ['reach', 0.04, 0, -18], { e: 'steady', fx: 'hit' }],
  [110, airborne('onbelly', -0.2, 0.5, 4), ['folded', 0.14, 0.02, 0], { e: 'steady', front: 'a' }],
  [1, airborne('onbelly', -0.2, 0.5, 4), airborne('onback', 0.3, 0.45, -30)],
  [150, ['onbelly', 0.3, 0.14], ['onback', 0.62], { e: 'speedup', fx: 'slam' }],
  [100, ['onbelly', 0.42, 0.2], ['onback', 0.7, 0.05], { e: 'slowdown' }],
  [110, ['onbelly', 0.46, 0.1], ['onback', 0.7], { e: 'speedup' }],
  [320, ['onbelly', 0.46, 0.1], ['onback', 0.7]],
]);

/** Leaps high, turns his body across the other man's chest and lands on top of him. */
const crossbody = () => keys([
  ...runUp(),
  [260, ['run', -1.0], FOE, { e: 'steady' }],
  [90, ['kneel', -0.9, 0, 8], FOE],
  [180, airborne('onbelly', -0.6, 0.86, -22), FOE, { e: 'slowdown', fx: 'whoosh' }],
  [120, airborne('onbelly', -0.2, 0.66, -6), ['reach', 0.03, 0, 8], { e: 'steady', fx: 'hit' }],
  [110, airborne('onbelly', 0.06, 0.56, 4), ['hurt', 0.26, 0.04, 34], { e: 'steady' }],
  [1, airborne('onbelly', 0.06, 0.56, 4), airborne('onback', 0.3, 0.45, -54)],
  [150, ['onbelly', 0.5, 0.16], ['onback', 0.6], { e: 'speedup', fx: 'slam' }],
  [90, ['onbelly', 0.52, 0.22], ['onback', 0.6, 0.04], { e: 'slowdown' }],
  [100, ['onbelly', 0.52, 0.14], ['onback', 0.6], { e: 'speedup' }],
  [320, ['onbelly', 0.52, 0.14], ['onback', 0.6]],
]);

/** Comes off the ropes and keeps running with the leg raised. */
const runningBoot = () => keys([
  ...runUp(),
  [290, ['run', -0.95], FOE, { e: 'steady' }],
  [90, ['kick', -0.66, 0.1, -26], FOE, { e: 'steady' }],
  [70, ['kick', -0.39, 0.08, -28], ['hurt', 0.06, 0.03, 20], { e: 'steady', fx: 'hit' }],
  [140, ['kick', -0.26, 0.02, -22], ['hurt', 0.24, 0.1, 36], { e: 'slowdown' }],
  ...fall(['step1', -0.2], ['stand', -0.14], 0.74),
]);

/* ---------- Weapons. w is the angle of the weapon in his hands: 0 points at him, -90 straight up. ---------- */

/** Raised high in both hands and brought down on the top of his head. */
const overhead = (wind: number, reach: number, hit: number, end: Step[]) => keys([
  [0, ['walk', START], FOE, { w: -60 }],
  [280, ['armsup', -reach - 0.14], FOE, { e: 'slowdown', w: -100 }],
  [wind, ['armsup', -reach - 0.18, 0, -14], FOE, { e: 'slowdown', w: -168 }],
  [110, ['swing', -reach, 0.03, 8], ['hurt', 0.03, 0, -8], { e: 'speedup', w: hit, fx: 'hit' }],
  ...end,
]);
/** He stands a moment with it, then topples back. */
const chairShot = (wind: number, reach: number) => overhead(wind, reach, -46, [
  [120, ['swing', -reach, 0, 12], ['hurt', 0.06, -0.03, 8], { e: 'slowdown', w: 6 }],
  [260, ['swing', -reach - 0.06, 0, 6], ['hurt', 0.1, 0, 16], { w: 24 }],
  ...([
    [110, ['stand', -0.72], ['hurt', 0.28, 0.05, 36], { w: 40 }],
    [1, ['stand', -0.72], airborne('onback', 0.32, 0.5, -54), { w: 40 }],
    [150, ['stand', -0.72], ['onback', 0.62], { e: 'speedup', fx: 'slam', w: 60 }],
    [90, ['stand', -0.72], ['onback', 0.62, 0.06], { e: 'slowdown', w: 66 }],
    [90, ['stand', -0.72], ['onback', 0.62], { e: 'speedup', w: 70 }],
    [260, ['stand', -0.72], ['onback', 0.62], { w: 70 }],
  ] satisfies Step[]),
]);
/** The can comes down over his head and he sinks under it. */
const trashCan = () => overhead(300, 0.6, -52, [
  [180, ['swing', -0.6, 0, 12], ['grip', 0.04, -0.06, -8], { e: 'slowdown', w: -14 }],
  [200, ['stand', -0.68], ['kneel', 0.08], { w: 40 }],
  ...([
    [220, ['stand', -0.68], ['kneel', 0.08, 0, -10], { w: 60 }],
    [150, ['stand', -0.7], ['onbelly', 0, 0], { e: 'speedup', fx: 'slam', w: 70 }],
    [300, ['stand', -0.7], ['onbelly', 0, 0], { w: 70 }],
  ] satisfies Step[]),
]);
/** The flat of the lid smacked into his face. */
const lid = () => keys([
  [0, ['walk', START], FOE, { w: 0 }],
  [280, ['windup', -0.66, 0, -6], FOE, { e: 'slowdown', w: -90 }],
  [200, ['windup', -0.72, 0, -16], FOE, { e: 'slowdown', w: -140 }],
  [90, ['swing', -0.46, 0.14, -6], ['hurt', 0.05, 0, 18], { e: 'speedup', fx: 'hit', w: -20 }],
  [130, ['swing', -0.42, 0.12, 6], ['hurt', 0.22, 0.04, 34], { e: 'slowdown', w: 10 }],
  [1, ['swing', -0.42, 0.12, 6], airborne('onback', 0.34, 0.5, -54), { w: 10 }],
  [150, ['swing', -0.46, 0, 6], ['onback', 0.64], { e: 'speedup', fx: 'slam', w: 40 }],
  [90, ['stand', -0.6], ['onback', 0.64, 0.05], { e: 'slowdown', w: 50 }],
  [340, ['stand', -0.66], ['onback', 0.64], { e: 'speedup', w: 70 }],
]);
/** Across the ribs to double him over, then down across his back. */
const cane = () => keys([
  [0, ['walk', START], FOE, { w: -60 }],
  [260, ['windup', -0.82], FOE, { e: 'slowdown', w: -140 }],
  [90, ['swing', -0.66, 0, 6], ['reach', 0.05, 0, -14], { e: 'speedup', w: 8, fx: 'hit' }],
  [180, ['swing', -0.66, 0, 10], ['reach', 0.08, 0, -20], { w: 30 }],
  [240, ['armsup', -0.72, 0, -12], ['grip', 0.08, 0, -30], { e: 'slowdown', w: -160 }],
  [100, ['swing', -0.6, 0, 16], ['reach', 0.06, -0.08, -26], { e: 'speedup', w: 16, fx: 'hit' }],
  ...crumple(['swing', -0.6, 0, 14], ['stand', -0.7], 0.08).map(
    ([ms, a, d, o]): Step => [ms, a, d, { ...o, w: 40 }]
  ),
]);
/** A full baseball swing through the body. */
const batSwing = (reach: number, wind: number) => keys([
  [0, ['walk', START], FOE, { w: -60 }],
  [280, ['windup', -0.76], FOE, { e: 'slowdown', w: -130 }],
  [wind, ['windup', -0.84, 0, -14], FOE, { e: 'slowdown', w: -175 }],
  [90, ['swing', -reach, 0, 6], ['reach', 0.06, 0, -18], { e: 'speedup', w: 0, fx: 'hit' }],
  [120, ['swing', -reach + 0.08, 0, 14], ['reach', 0.14, 0, -24], { e: 'slowdown', w: 20 }],
  [200, ['swing', -reach + 0.04, 0, 8], ['grip', 0.14, 0, -30], { w: 40 }],
  ...crumple(['stand', -0.66], ['stand', -0.7], 0.12).map(
    ([ms, a, d, o]): Step => [ms, a, d, { ...o, w: 70 }]
  ),
]);
/** Held short in both hands and the head rammed straight into the face. */
const sledgehammer = () => overhead(320, 0.66, -30, [
  [150, ['swing', -0.62, 0.03, 10], ['hurt', 0.2, 0.04, 26], { e: 'slowdown', w: -6 }],
  [1, ['swing', -0.62, 0.03, 10], airborne('onback', 0.36, 0.52, -54), { w: -6 }],
  [150, ['swing', -0.66], ['onback', 0.66], { e: 'speedup', fx: 'slam', w: 20 }],
  [90, ['stand', -0.72], ['onback', 0.66, 0.06], { e: 'slowdown', w: 30 }],
  [100, ['stand', -0.72], ['onback', 0.66], { e: 'speedup', w: 40 }],
  [320, ['stand', -0.72], ['onback', 0.66], { w: 40 }],
]);

export const REAL_STRIKES: Record<string, MoveKey[]> = {
  quick_jabs: jabs(),
  knife_edge_chop: chop(),
  blaze_chop: chop(),
  heavy_forearm: heavyForearm(),
  iron_forearm: heavyForearm(),
  elbow_smash: elbowSmash(),
  headbutt: headbutt(),
  european_uppercut: uppercut(),
  spinning_backfist: spinFist(),
  body_kick: bodyKick(),
  haymaker: haymaker(),
  big_boot: bigBoot(),
  superkick: superkick(),
  dropkick: dropkick(),
  volt_dropkick: dropkick(),
  enzuigiri_kick: enzuigiri(),
  low_blow: lowBlow(),
  irish_whip_clothesline: whip(),
  running_lariat: lariat(),
  anvil_lariat: lariat(),
  thunder_lariat: thunderLariat(),
  running_dropkick: runningDropkick(),
  flying_shoulder_block: shoulderBlock(),
  spear: spear(),
  flying_crossbody: crossbody(),
  running_big_boot: runningBoot(),
  folding_chair: chairShot(240, 0.64),
  reinforced_steel_chair: chairShot(360, 0.64),
  kendo_stick: cane(),
  bamboo_cane: cane(),
  lead_pipe: batSwing(0.6, 180),
  '2x4_plank': batSwing(0.7, 260),
  barbed_wire_bat: batSwing(0.68, 260),
  sledgehammer: sledgehammer(),
  trash_can: trashCan(),
  trash_can_lid: lid(),
};
