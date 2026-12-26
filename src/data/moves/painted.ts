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
/** Moves painted for all four bodies; the rest only exist for two average-build men. */
export const PAINTED_FOR_ALL: ReadonlySet<string> = new Set(['ddt_spike']);

export const PAINTED_KEYS: Record<string, MoveKey[]> = {
  ddt_spike: [
    { t: 0, a: man('walk', -0.8), d: man('stand', 0), e: 'steady', front: 'a' },
    { t: 260, a: man('ddt_a1', -0.2), d: man('ddt_d1', 0.22), e: 'steady', front: 'a' },
    { t: 620, a: man('ddt_a2', -0.16), d: man('ddt_d2', 0.0), e: 'slowdown', front: 'a' },
    { t: 820, a: man('ddt_a3', -0.2), d: man('ddt_d3', -0.12), e: 'speedup', fx: 'whoosh', front: 'a' },
    { t: 960, a: man('ddt_a4', -0.1), d: man('ddt_d4', -0.24, -0.04), e: 'snap', fx: 'slam', front: 'd' },
    { t: 1700, a: man('ddt_a4', -0.1), d: man('ddt_d4', -0.24, -0.04), e: 'steady', front: 'd' },
  ],
  // placed where the guides drew them, so his hands stay on the other man (docs/guides)
  snap_suplex: [
    { t: 0, a: man('walk', -0.8), d: man('stand', 0), e: 'steady', front: 'a' },
    { t: 220, a: man('sup_a1', -0.106, 0.0), d: man('sup_d1', 0.0, -0.026), e: 'steady', front: 'a' },
    { t: 460, a: man('sup_a2', -0.072, -0.051), d: man('sup_d2', -0.064, 0.0), e: 'snap' },
    { t: 680, a: man('sup_a3', -0.184, -0.023), d: man('sup_d3', -0.093, 0.448), e: 'snap' },
    { t: 860, a: man('sup_a4', -0.116, -0.018), d: man('sup_d4', -0.132, 0.43), e: 'snap', fx: 'crowd' },
    { t: 1260, a: man('sup_a5', -0.212, -0.07), d: man('sup_d5', -0.52, -0.038), e: 'snap', fx: 'whoosh' },
    { t: 1400, a: man('sup_a6', -0.21, 0.0), d: man('sup_d6', -0.8, 0.07), e: 'snap', fx: 'slam' },
    { t: 2100, a: man('sup_a6', -0.21, 0.0), d: man('sup_d6', -0.8, 0.07), e: 'snap' },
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
