import type { PairScene } from '../three/pairRenderer';
import { MAX_MODEL_FRAME_MS } from './frameClock';

interface Cycle {
  from: number;
  to: number;
  start: number;
  elapsed: number;
  sinceDraw: number;
  duration: number;
  turnAt: number;
  turned: boolean;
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
  if (!Number.isFinite(ms) || ms <= 0) return;
  // A new strain starts from the picture already on screen, even if the earlier one was interrupted.
  const start = Math.max(from, Math.min(to, h.clip));
  const backward = start - from;
  const distance = backward + to - from;
  // Leave one maximum game-frame delta before the action deadline, so slow devices still settle in time.
  const budget = Math.min(ms, Math.max(2 * DRAW_MS, ms - MAX_MODEL_FRAME_MS));
  const duration = Math.min(budget, Math.max(Math.min(ms, 2 * MAX_MODEL_FRAME_MS), distance));
  h.strain = 0;
  h.wrench = {
    from,
    to,
    start,
    elapsed: 0,
    sinceDraw: 0,
    duration,
    turnAt: (duration * backward) / distance,
    turned: false,
  };
}

/** Sample elapsed action time, not one named key per rendered frame: dense keys cannot delay a turn.
 * Preserve both endpoints when frames permit, drop intermediate samples rather than build a backlog.
 * No impact dispatch or turn callback; the submission system owns damage and escape. */
export function updateWrench(h: WrenchState, dt: number, show: (shake: number) => boolean): boolean {
  const cycle = h.wrench;
  if (!cycle) {
    if (h.strain <= 0) return false;
    const before = h.strain;
    h.strain = Math.max(0, h.strain - dt);
    if (show(h.strain > 0 ? Math.sin(h.strain / 30) * h.metre * 0.04 : 0)) return true;
    h.strain = before;
    return false;
  }
  const before = { ...cycle };
  cycle.elapsed += Math.max(0, dt);
  cycle.sinceDraw += Math.max(0, dt);
  const done = cycle.elapsed >= cycle.duration;
  // Keep the last draw slot for the exact held endpoint, and never render more than 15 fps.
  if (!done && (cycle.sinceDraw < DRAW_MS || cycle.duration - cycle.elapsed < DRAW_MS)) return false;
  let next: number;
  if (done) {
    next = cycle.to;
    h.wrench = undefined;
  } else if (cycle.elapsed < cycle.turnAt) {
    next = cycle.start + (cycle.from - cycle.start) * (cycle.elapsed / cycle.turnAt);
  } else if (!cycle.turned) {
    next = cycle.from;
    cycle.turned = true;
  } else {
    next = cycle.from + (cycle.to - cycle.from) * ((cycle.elapsed - cycle.turnAt) / (cycle.duration - cycle.turnAt));
  }
  cycle.sinceDraw = 0;
  if (h.clip === next) return false;
  const previousClip = h.clip;
  h.clip = next;
  if (show(0)) return true;
  // A failed native draw must not consume the held sample or its action clock.
  // Release and the next strain both begin at the last visible picture.
  h.clip = previousClip;
  h.wrench = before;
  return false;
}
