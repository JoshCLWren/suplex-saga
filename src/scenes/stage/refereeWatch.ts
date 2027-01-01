import type { RingGeometry } from './types';

export interface RefereeWatch {
  focus: number;
  side: -1 | 1;
  checking: boolean;
}

export const INITIAL_REFEREE_WATCH: RefereeWatch = { focus: 0.5, side: -1, checking: false };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Record the match action relative to the ring, not the current viewport pixels. */
export function watchPair(ring: RingGeometry, attackerX: number, defenderX: number, checking = false): RefereeWatch {
  const width = Math.max(1, ring.right - ring.left);
  const focus = checking ? defenderX : (attackerX + defenderX) / 2;
  return { focus: clamp((focus - ring.left) / width, 0, 1), side: defenderX >= attackerX ? 1 : -1, checking };
}

/** Work from the far side, with enough space to stay inside the projected side ropes. */
export function refereeWatchSpot(ring: RingGeometry, unit: number, watch: RefereeWatch) {
  const width = ring.right - ring.left;
  const y = ring.top + (ring.bottom - ring.top) * (watch.checking ? 0.14 : 0.06);
  const focus = ring.left + width * watch.focus;
  const [left, right] = ring.interiorAt?.(y) ?? [ring.left, ring.right];
  const room = Math.max(0, right - left);
  const inset = Math.min(room / 2, unit * 0.33);
  const x = clamp(focus + watch.side * Math.min(width * 0.22, unit * 0.7), left + inset, right - inset);
  return { x, y, faceLeft: x > focus };
}
