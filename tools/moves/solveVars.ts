/**
 * The numbers the pose solver may change, and how it reads and writes them in a move file's JSON. Author-time only:
 * it edits a copy of the file and touches no runtime code. Only fields a hand or foot can move in the start frame are
 * editable: the hips, and a hand or foot whose target is a fixed place (`space`) measured from `start`.
 */
import type { Role } from '../../src/data/moveFile/sample';

type Json = any;
export type Axis = 'forward' | 'up' | 'right';
export const AXES: readonly Axis[] = ['forward', 'up', 'right'];
export const LIMBS = ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const;
export type Limb = (typeof LIMBS)[number];
/** What a variable is a number of: the root (hips) or one hand or foot target. */
export type Part = 'root' | Limb;
export interface Var {
  role: Role;
  /** Index into the result's poses. */
  pose: number;
  part: Part;
  axis: Axis;
}
export const varKey = (v: Var) => `${v.role}|${v.pose}|${v.part}|${v.axis}`;
export const sameVar = (a: Var, b: Var) => varKey(a) === varKey(b);

export interface Sizes {
  attacker: string;
  defender: string;
}
export const resultOf = (json: Json, id: string): Json => json.results.find((r: Json) => r.id === id);

/** The man object an edit lands in: the override for exactly this pair of sizes if the file has one, else the pose
 * itself (which every size pair without an override also uses). */
export function manOf(json: Json, resultId: string, poseIndex: number, role: Role, sizes: Sizes): Json {
  const pose = resultOf(json, resultId).poses[poseIndex];
  const over = (json.sizeOverrides as Json[]).find(
    (o) =>
      o.result === resultId &&
      o.pose === pose.id &&
      o.who === role &&
      o.attackerSize === sizes.attacker &&
      o.defenderSize === sizes.defender
  );
  return over ? over.man : pose[role];
}

/** The object holding the variable's number, or undefined when it is not editable (a body, ring or relaxed target,
 * a point measured from a corner, a foot that is meant to slide). */
function holder(man: Json, part: Part): Json | undefined {
  if (part === 'root') return man.hips.from === 'start' ? man.hips : undefined;
  const limb = man[part];
  const t = limb?.target;
  return t?.kind === 'space' && t.from === 'start' ? t : undefined;
}
export function read(json: Json, resultId: string, v: Var, sizes: Sizes): number | undefined {
  const h = holder(manOf(json, resultId, v.pose, v.role, sizes), v.part);
  return h ? (h[v.axis] as number) : undefined;
}
export const editable = (json: Json, resultId: string, v: Var, sizes: Sizes) =>
  read(json, resultId, v, sizes) !== undefined;
export function shift(json: Json, resultId: string, v: Var, delta: number, sizes: Sizes): boolean {
  const h = holder(manOf(json, resultId, v.pose, v.role, sizes), v.part);
  if (!h) return false;
  h[v.axis] = Math.round((h[v.axis] + delta) * 10000) / 10000;
  return true;
}
export function assign(json: Json, resultId: string, v: Var, value: number, sizes: Sizes): boolean {
  const h = holder(manOf(json, resultId, v.pose, v.role, sizes), v.part);
  if (!h) return false;
  h[v.axis] = Math.round(value * 10000) / 10000;
  return true;
}

/** An edit: shift one variable. */
export interface Edit {
  v: Var;
  delta: number;
}
/** Merge edits on the same variable, keeping the larger magnitude of the larger sign (never a sum: two findings about
 * the same frame ask for the same move, not twice the move). */
export function merge(edits: readonly Edit[]): Edit[] {
  const by = new Map<string, Edit>();
  for (const e of edits) {
    const k = varKey(e.v);
    const at = by.get(k);
    if (!at || Math.abs(e.delta) > Math.abs(at.delta)) by.set(k, e);
  }
  return [...by.values()];
}
export const scale = (edits: readonly Edit[], by: number): Edit[] =>
  edits.map((e) => ({ v: e.v, delta: e.delta * by }));

/** Apply edits to a copy. Returns undefined when any edit lands on a field that is not editable. */
export function applyEdits(json: Json, resultId: string, edits: readonly Edit[], sizes: Sizes): Json | undefined {
  const copy = structuredClone(json);
  for (const e of edits) if (!shift(copy, resultId, e.v, e.delta, sizes)) return undefined;
  return copy;
}

/** The edit's total size, as the root-sum-square of every shift: the "how much did it change" figure. */
export const magnitude = (edits: readonly Edit[]) => Math.hypot(0, ...edits.map((e) => e.delta));

/** A half-size spill onto the neighbouring keys of a root-height edit, so the correction rises and falls instead of
 * stepping. Only ever adds to a neighbour that has no edit of its own, in the same direction. */
export function spill(edits: readonly Edit[], poseCount: number, fraction = 0.5): Edit[] {
  const have = new Set(edits.map((e) => varKey(e.v)));
  const out = [...edits];
  for (const e of edits)
    for (const d of [-1, 1]) {
      const k = e.v.pose + d;
      if (k < 0 || k >= poseCount) continue;
      const n: Var = { ...e.v, pose: k };
      if (have.has(varKey(n))) continue;
      have.add(varKey(n));
      out.push({ v: n, delta: e.delta * fraction });
    }
  return out;
}
