/**
 * Moves with poses painted for them. Only two plain average-build men have the art, so everyone else
 * plays the move as written in library.ts.
 */
import type { BodyKey, MoveKey, PoseName } from './format';

const at = (p: PoseName, x: number, y: number, f: 1 | -1): BodyKey => ({ p, x, y, r: 0, f });
const man = (p: PoseName, x: number, y = 0) => at(p, x, y, 1);
/** He is turned away from the attacker. */
const foe = (p: PoseName, x: number, y = 0) => at(p, x, y, -1);

// ger_d3 is raised 0.23 of a body inside its frame, so his hanging head stays in it: add that to y.
// ver_d3 is raised 0.17 of a body inside its frame, as ger_d3 is.
const LAND = -0.62;
/** Lock, lift, a long hang with him straight up, and the fall back. `h` is how high it starts from. */
const vertical = (t: number, h: number, anchor?: BodyKey['at']): MoveKey[] => {
  const on = (b: BodyKey): BodyKey => (anchor ? { ...b, at: anchor } : b);
  const k = (ms: number, a: BodyKey, d: BodyKey, e: MoveKey['e'], extra?: Partial<MoveKey>): MoveKey => ({ t: t + ms, a, d, e, ...extra });
  return [
    k(0, on(man('ver_a1', -0.27, h)), on(man('ver_d1', 0.02, h)), 'smooth', { front: 'a', fx: 'hit' }),
    k(300, on(man('ver_a1', -0.27, h)), on(man('ver_d1', 0.02, h)), 'smooth'),
    k(520, on(man('ver_a2', -0.3, h)), on(man('ver_d2', -0.18, h + 0.36)), 'speedup', { fx: 'whoosh' }),
    k(720, on(man('ver_a3', -0.32, h)), on(man('ver_d3', -0.32, h + 0.68)), 'slowdown', { fx: 'crowd' }),
    // the hang
    k(1320, on(man('ver_a3', -0.33, h)), on(man('ver_d3', -0.33, h + 0.71)), 'smooth'),
    k(1450, on(man('ver_a3', -0.45, h)), on({ ...man('ver_d3', -0.75, h + 0.55), r: -35 }), 'speedup'),
    k(1560, man('ver_a4', LAND), man('ver_d4', LAND - 1.02), 'speedup', { fx: 'slam' }),
    k(1640, man('ver_a4', LAND, 0.07), man('ver_d4', LAND - 1.08, 0.12), 'slowdown'),
    k(1730, man('ver_a4', LAND), man('ver_d4', LAND - 1.1), 'speedup'),
    k(2200, man('ver_a4', LAND), man('ver_d4', LAND - 1.1), 'steady'),
  ];
};

export const PAINTED_KEYS: Record<string, MoveKey[]> = {
  snap_suplex: [
    { t: 0, a: man('walk', -0.8), d: man('stand', 0), e: 'steady' },
    ...vertical(230, 0),
  ],
  superplex: [
    { t: 0, a: man('run', -1.25), d: { ...man('sit', 0, 0.62), at: 'farRope' }, e: 'smooth' },
    { t: 355, a: { ...man('reach', -0.36), at: 'farRope' }, d: { ...man('sit', 0, 0.62), at: 'farRope' }, e: 'slowdown', front: 'a' },
    // up the turnbuckle after him: he cannot lift anybody from thin air
    { t: 470, a: { ...man('step1', -0.33, 0.16), at: 'farRope' }, d: { ...man('sit', 0, 0.62), at: 'farRope' }, e: 'speedup', fx: 'rope' },
    { t: 610, a: { ...man('kneel', -0.31, 0.34), at: 'farRope' }, d: { ...man('sit', 0, 0.62), at: 'farRope' }, e: 'slowdown' },
    { t: 745, a: { ...man('reach', -0.29, 0.45), at: 'farRope' }, d: { ...man('sit', 0, 0.62), at: 'farRope' }, e: 'smooth' },
    ...vertical(900, 0.45, 'farRope'),
  ],
  german_suplex: [
    { t: 0, a: man('walk', -0.8), d: foe('backturned', 0), e: 'steady' },
    { t: 220, a: man('ger_a1', -0.27), d: foe('ger_d1', 0), e: 'steady', front: 'd' },
    { t: 520, a: man('ger_a2', -0.27), d: foe('ger_d2', 0.06, 0.06), e: 'slowdown' },
    { t: 760, a: man('ger_a3', -0.31), d: foe('ger_d3', -0.1, 0.09), e: 'speedup', fx: 'crowd' },
    { t: 980, a: man('ger_a4', -0.26), d: foe('ger_d4', -0.24), e: 'speedup', fx: 'slam', front: 'a' },
    { t: 1700, a: man('ger_a4', -0.26), d: foe('ger_d4', -0.24), e: 'steady' },
  ],
};
