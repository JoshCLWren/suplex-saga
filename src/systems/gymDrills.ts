import type { SaveData } from '../types';

// The existing Ring Drills result, shared with its old training screen and current gym lobby.
export const RING_DRILL_REWARD = Object.freeze({ staGain: 6, hpGain: 10, cashEarned: 16 });

/** Only player settlements increment wins/losses (not booking, rest, reload or simulated rivals). */
export function gymMatchCount(data: Pick<SaveData, 'wins' | 'losses'>): number {
  return data.wins + data.losses;
}

/** A new/older gym save starts available. Missed intervals cannot be banked. */
export function canRunGymDrill(data: SaveData, id: string): boolean {
  return (
    Boolean(data.gym && data.rosterIds[0] === id && data.wrestlers[id]) &&
    (data.gymDrillAtMatch ?? -1) < gymMatchCount(data)
  );
}

export type DrillGrade = 'perfect' | 'good' | 'miss';
export const DRILL_REBOUNDS = 6;
export const DRILL_LATE_MS = 180;
const perfectMs = 80;
const firstLegMs = 1700;
const accelerationMs = 60;

export type DrillRun = { elapsed: number; grades: DrillGrade[]; attempt?: DrillGrade };
export const newDrillRun = (): DrillRun => ({ elapsed: 0, grades: [] });
export const drillLegTime = (leg: number) => firstLegMs - Math.min(DRILL_REBOUNDS - 1, leg) * accelerationMs;

export function tapDrill(run: DrillRun): DrillRun {
  if (run.grades.length >= DRILL_REBOUNDS || run.attempt) return run;
  const missBy = Math.abs(run.elapsed - drillLegTime(run.grades.length));
  const attempt = missBy <= perfectMs ? 'perfect' : missBy <= DRILL_LATE_MS ? 'good' : 'miss';
  return { ...run, attempt };
}

export function advanceDrill(run: DrillRun, ms: number): DrillRun {
  if (!Number.isFinite(ms) || ms <= 0 || run.grades.length >= DRILL_REBOUNDS) return run;
  const end = drillLegTime(run.grades.length) + DRILL_LATE_MS;
  if (run.elapsed + ms < end) return { ...run, elapsed: run.elapsed + ms };
  return { elapsed: 0, grades: [...run.grades, run.attempt ?? 'miss'] };
}

export function drillReward(grades: readonly DrillGrade[]) {
  if (grades.length !== DRILL_REBOUNDS || grades.some((g) => g !== 'perfect' && g !== 'good' && g !== 'miss'))
    return undefined;
  const perfects = grades.filter((g) => g === 'perfect').length;
  const goods = grades.filter((g) => g === 'good').length;
  const score = perfects * 2 + goods;
  const xp = 2 + score;
  const stamina = Math.round((6 * score) / (2 * DRILL_REBOUNDS));
  return { perfects, goods, misses: DRILL_REBOUNDS - perfects - goods, score, xp, stamina };
}

/** The spent marker is durable before play. A live reservation is intentionally not restorable
 * after reload or navigation: an abandoned drill cannot be replayed for a better score. */
const pending = new WeakMap<SaveData, { id: string; match: number }>();
export function reserveGymDrill(data: SaveData, id: string): boolean {
  if (!canRunGymDrill(data, id)) return false;
  const match = gymMatchCount(data);
  data.gymDrillAtMatch = match;
  pending.set(data, { id, match });
  return true;
}
export function abandonGymDrill(data: SaveData): void {
  pending.delete(data);
}
export function claimGymDrill(data: SaveData, id: string, grades: readonly DrillGrade[]) {
  const hold = pending.get(data);
  const reward = drillReward(grades);
  if (!hold || !reward || hold.id !== id || hold.match !== gymMatchCount(data)) return undefined;
  pending.delete(data);
  data.gymConditioning = { match: hold.match, stamina: reward.stamina };
  return reward;
}
export function conditioningStamina(data: SaveData, id: string): number {
  const buff = data.gymConditioning;
  if (!data.gym || data.rosterIds[0] !== id || !buff || buff.match !== gymMatchCount(data)) return 0;
  return Number.isInteger(buff.stamina) && buff.stamina >= 0 && buff.stamina <= 6 ? buff.stamina : 0;
}
