/**
 * Moves with poses painted for them. Only two plain average-build men have the art, so everyone else
 * plays the move as written in library.ts.
 */
import type { BodyKey, MoveKey, PoseName } from './format';

const at = (p: PoseName, x: number, y: number, f: 1 | -1): BodyKey => ({ p, x, y, r: 0, f });
const man = (p: PoseName, x: number, y = 0) => at(p, x, y, 1);
/** He is turned away from the attacker. */
const foe = (p: PoseName, x: number, y = 0) => at(p, x, y, -1);

export const PAINTED_KEYS: Record<string, MoveKey[]> = {
  german_suplex: [
    { t: 0, a: man('walk', -0.8), d: foe('backturned', 0), e: 'steady' },
    { t: 220, a: man('ger_a1', -0.34), d: foe('ger_d1', 0), e: 'steady', front: 'd' },
    { t: 520, a: man('ger_a2', -0.34), d: foe('ger_d2', 0.08, 0.07), e: 'slowdown' },
    { t: 760, a: man('ger_a3', -0.39), d: foe('ger_d3', -0.12, 0.39), e: 'speedup', fx: 'crowd' },
    { t: 980, a: man('ger_a4', -0.32), d: foe('ger_d4', -0.3), e: 'speedup', fx: 'slam', front: 'a' },
    { t: 1700, a: man('ger_a4', -0.32), d: foe('ger_d4', -0.3), e: 'steady' },
  ],
};
