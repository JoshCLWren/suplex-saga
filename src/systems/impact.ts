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
    ? { freezeMs: between(80, 260, w), shakeMs: between(120, 320, w), shake: between(0.007, 0.02, w), sparks: Math.round(between(10, 24, w)) }
    : { freezeMs: between(60, 160, w), shakeMs: between(60, 180, w), shake: between(0.004, 0.012, w), sparks: Math.round(between(6, 14, w)) };
}
