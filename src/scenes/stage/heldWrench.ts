import type { PairScene } from '../three/pairRenderer';

interface Cycle {
  from: number;
  to: number;
  direction: -1 | 1;
  accumulated: number;
  rate: number;
}

/** State for visual-only strain. clip is always the last drawn native time, including on early release. */
export interface WrenchState {
  strain: number;
  clip: number;
  metre: number;
  scene: Pick<PairScene, 'file' | 'keys'>;
  wrench?: Cycle;
}

const DRAW_MS = 1000 / 15;

export function startWrench(h: WrenchState, ms: number): void {
  const from = h.scene.file?.heldLoopFrom;
  const to = h.scene.file?.held;
  if (from === undefined || to === undefined || from >= to) {
    h.strain = ms;
    return;
  }
  // A second action while already wrenching continues the same cycle, never jumps to a new pose.
  if (h.wrench) return;
  // Fit one authored back-and-forth within the action window when possible; never slow a short cycle.
  h.wrench = { from, to, direction: -1, accumulated: 0, rate: Math.max(1, (2 * (to - from)) / Math.max(ms, 1)) };
}

/** Draw at most 15 fps during the optional loop. Land on named boundaries even on a slow frame.
 * No impact dispatch or turn callbacks: the submission system owns damage and escape. */
export function updateWrench(h: WrenchState, dt: number, show: (shake: number) => void): boolean {
  const cycle = h.wrench;
  if (!cycle) {
    if (h.strain <= 0) return false;
    h.strain = Math.max(0, h.strain - dt);
    show(h.strain > 0 ? Math.sin(h.strain / 30) * h.metre * 0.04 : 0);
    return true;
  }
  cycle.accumulated += Math.max(0, dt);
  if (cycle.accumulated < DRAW_MS) return false;
  const forward = cycle.direction === 1;
  const end = forward ? cycle.to : cycle.from;
  const proposed = h.clip + cycle.direction * cycle.accumulated * cycle.rate;
  let next = forward ? Math.min(end, proposed) : Math.max(end, proposed);
  for (const key of h.scene.keys ?? []) {
    if (forward ? key > h.clip && key < next : key < h.clip && key > next) next = key;
  }
  cycle.accumulated = 0;
  h.clip = next;
  if (next === end) {
    if (forward) h.wrench = undefined;
    else cycle.direction = 1;
  }
  show(0);
  return true;
}
