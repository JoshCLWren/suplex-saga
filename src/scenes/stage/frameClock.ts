import { advancePresentation } from '../../data/moveFile/presentationClock';
// A slow device advances by real elapsed time, but never rushes across authored poses or impact.
export const MAX_MODEL_FRAME_MS = 250;

/** Normal frame timing stays unchanged; late rendered frames can catch up at a bounded rate. */
export function modelFrameDelta(deltaMs: number, rawDeltaMs: number): number {
  if (!Number.isFinite(rawDeltaMs) || rawDeltaMs <= 50) return Math.min(deltaMs, 50);
  return Math.min(MAX_MODEL_FRAME_MS, Math.max(deltaMs, rawDeltaMs));
}

/** Late frames must still show the next named pose and impact exactly before advancing past it. */
export function nextFileClipTime(
  clip: number,
  end: number,
  dt: number,
  keys: readonly number[],
  impact: number,
  landed: boolean,
  emphasis = 0
): number {
  const next = advancePresentation(clip, end, dt, impact, emphasis);
  // Even ordinary frames must draw the actual authored cue before the damage callback.
  const event = !landed && impact >= clip && impact <= next ? impact : next;
  if (dt <= 50) return event;
  const boundaries = landed ? keys : [...keys, impact];
  return boundaries.reduce((first, key) => (key > clip && key < first ? key : first), event);
}
