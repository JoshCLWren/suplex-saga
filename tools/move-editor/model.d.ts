export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];

export interface Pose {
  root: { pos: Vec3; quat: Quat };
  bones: Record<string, Quat>;
  shifts?: Record<string, Vec3>;
}

export interface Pair {
  A: Pose;
  B: Pose;
}

export interface MoveKey {
  frame: number;
  pair: Pair;
}

export interface Draft {
  id: string;
  fps: number;
  length: number;
  keys: MoveKey[];
}

export interface WorldPose {
  root: Vec3;
  rot: Quat;
  bones: Record<string, [number, number, number, number, number, number, number]>;
}

export interface Sheet {
  move: string;
  family: string;
  sheet: string;
  rules: string;
  actions: { A: string; B: string };
  comment: string;
  fps: number;
  keys: { frame: number; A: WorldPose; B: WorldPose }[];
}

export function normalize(q: Quat): Quat;
export function multiply(a: Quat, b: Quat): Quat;
export function axisAngle(axis: Vec3, angle: number): Quat;
export function slerp(a: Quat, b: Quat, t: number): Quat;
export function copyPose(pose: Pose): Pose;
export function copyPair(pair: Pair): Pair;
export function lerpPose(a: Pose, b: Pose, t: number): Pose;
export function lerpPair(a: Pair, b: Pair, t: number): Pair;
export function createDraft(id: string): Draft;
export function keyAt(draft: Draft, frame: number): number;
export function pairAt(draft: Draft, frame: number): Pair | null;
export function putKey(draft: Draft, frame: number, pair: Pair): number;
export function dropKey(draft: Draft, frame: number): void;
export function retimeKey(draft: Draft, from: number, to: number): number;
export function setLength(draft: Draft, length: number): void;
export function sampleKeys(keys: MoveKey[], frame: number): Pair | null;
export function borrow(draft: Draft, sourceKeys: MoveKey[], from: number, to: number, at: number): number;
export function parseFrames(spec: { keys?: { frame: number }[] }): number[];
export function camel(id: string): string;
export function toBlenderPos(pos: Vec3): Vec3;
export function toBlenderQuat(q: Quat): Quat;
export function sheetFromWorld(draft: Draft, worldKeys: { frame: number; A: WorldPose; B: WorldPose }[]): Sheet;
