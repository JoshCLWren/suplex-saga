/** Authored seconds remain the sole event/key coordinate. This monotone, reversible presentation mapping
 * adjusts only how fast a player reaches those seconds. The editor and physical sampler still sample authored time. */
export function presentationAt(clip: number, event: number, emphasis: number): number {
  const strength = Math.max(0, Math.min(1, emphasis));
  if (!strength || !Number.isFinite(event)) return clip;
  const lead = Math.min(event, 280);
  const before = event - lead;
  if (lead > 0 && clip > before && clip < event) {
    const t = (clip - before) / lead;
    // Slow anticipation, then a continuously increasing speed into contact (arrival time remains the same).
    return clip + lead * strength * 0.46 * t * t * (1 - t);
  }
  const recovery = 180;
  if (clip > event && clip < event + recovery) {
    const t = (clip - event) / recovery;
    // Decelerate the authored reaction; taper to its unmodified clock. No synthetic displaced pose.
    return clip + recovery * strength * 0.36 * t * (1 - t) * (1 - t);
  }
  return clip;
}

/** Advancing the mapped clock uses an inverse rather than a per-frame speed multiplier, so frame partitions
 * do not change the trajectory. Exact event/key clamps live in the caller. Units may be any shared time unit;
 * the presentation windows are milliseconds. */
export function advancePresentation(clip: number, end: number, dt: number, event: number, emphasis: number): number {
  if (!emphasis || !Number.isFinite(event)) return Math.min(end, clip + dt);
  if (dt <= 0 || clip >= end) return clip;
  const target = presentationAt(clip, event, emphasis) + dt;
  if (target >= presentationAt(end, event, emphasis)) return end;
  let lo = clip,
    hi = end;
  for (let i = 0; i < 36; i++) {
    const mid = (lo + hi) / 2;
    if (presentationAt(mid, event, emphasis) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
