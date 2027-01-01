/** How hard a landed blow looks: the pause on contact, the camera shake and the sparks, by the move's power. */
export interface Impact {
  freezeMs: number;
  shakeMs: number;
  shake: number;
  sparks: number;
}

/** Power at or below this looks like a jab; at or above the top, like a finisher. */
const LIGHT = 0.8;
const HEAVY = 1.9;

const between = (lo: number, hi: number, w: number) => Math.round((lo + (hi - lo) * w) * 1000) / 1000;

export function impactOf(kind: 'hit' | 'slam', power: number): Impact {
  const w = Math.min(1, Math.max(0, (power - LIGHT) / (HEAVY - LIGHT)));
  return kind === 'slam'
    ? {
        freezeMs: between(80, 260, w),
        shakeMs: between(120, 320, w),
        shake: between(0.007, 0.02, w),
        sparks: Math.round(between(10, 24, w)),
      }
    : {
        freezeMs: between(60, 160, w),
        shakeMs: between(60, 180, w),
        shake: between(0.004, 0.012, w),
        sparks: Math.round(between(6, 14, w)),
      };
}

/** Actual settled gameplay damage, not a move's nominal power. Camera and hit-stop belong to this game. */
export function damageImpact(
  kind: 'hit' | 'slam',
  damage: number,
  reducedMotion = false
): Impact & { emphasis: number } {
  const w = Number.isFinite(damage) ? Math.max(0, Math.min(1, damage / 50)) : 0;
  if (!w) return { freezeMs: 0, shakeMs: 0, shake: 0, sparks: 0, emphasis: 0 };
  const heavy = kind === 'slam';
  return {
    freezeMs: reducedMotion ? 0 : between(heavy ? 35 : 15, heavy ? 105 : 65, w),
    shakeMs: reducedMotion ? 0 : between(70, 130, w),
    // Keep well inside existing fit padding. Do not change camera zoom or pair/stage geometry.
    shake: reducedMotion ? 0 : between(0.001, heavy ? 0.0035 : 0.0025, w),
    sparks: reducedMotion ? 0 : Math.round(between(3, heavy ? 14 : 9, w)),
    emphasis: reducedMotion ? 0 : w,
  };
}

export function reducedImpactMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
