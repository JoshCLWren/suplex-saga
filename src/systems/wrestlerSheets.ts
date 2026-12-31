// Builds each wrestler's pose sheet: painted art at once, 3D models as their pictures arrive.
import type { Loop } from '../data/moves/format';
import { cutId, loopsOf, MOVES } from '../data/moves';
import type Phaser from 'phaser';
import type { WrestlerAppearance } from '../types';
import { DOLL_FRAME_COUNT, DOLL_FRAME_H, DOLL_FRAME_W, DOLL_SHEET_H, DOLL_SHEET_W, dollFrameOrigin } from './paperDoll';
import { paintModelSheet } from '../scenes/three/modelSheet';
import { GYM_SHEET_FRAMES } from '../scenes/three/gymSheetFrames';
import { noteModelTexture } from '../scenes/three/hands';
import { supportSpriteUnit } from '../scenes/three/modelScale';

/**
 * A phone keeps half-size sheets. A battle royal needs fifteen, and at full size they are more picture
 * memory than a phone browser allows, so it closes the game. Half size is still about what the screen shows.
 */
function sheetScale(): number {
  return typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 600 ? 0.5 : 1;
}
export const SHEET_SCALE = sheetScale();

/** Sprite scale that makes a standing wrestler as tall as the old 118px frame did at scale 1. */
export const WRESTLER_SPRITE_UNIT = supportSpriteUnit(sheetScale());
/** People in the walk-around rooms are drawn this much larger, to match the painted furniture and doors. */
export const ROOM_PEOPLE = 1.45;
export const ROOM_SPRITE_UNIT = WRESTLER_SPRITE_UNIT * ROOM_PEOPLE;
/** The street shows whole buildings, so a man out there has to be much smaller to fit through their doors. */
export function roomPeople(room: string): number {
  return room === 'streets' ? ROOM_PEOPLE * 0.45 : ROOM_PEOPLE;
}

/** Phaser.Textures.FilterMode.LINEAR; the rule tests import this file, so Phaser stays type-only. */
export const LINEAR_FILTER = 0;

const builtLooks = new WeakMap<Phaser.Textures.Texture, string>();

interface FrameWaiter {
  poses: number[];
  run: () => void;
}

interface SheetState {
  ready: boolean;
  scale: number;
  complete: boolean;
  /** Poses drawn into the CPU canvas but not yet uploaded by refresh(). */
  painted: Set<number>;
  /** Poses uploaded to the GPU texture and safe to show. */
  published: Set<number>;
  waiters: Array<() => void>;
  failures: Array<() => void>;
  failed: boolean;
  frameWaiters: FrameWaiter[];
  generation: number;
  cancel?: () => void;
  gymModel?: string;
}
const sheetStates = new Map<string, SheetState>();

function sheetState(textureKey: string): SheetState {
  let state = sheetStates.get(textureKey);
  if (!state) {
    state = {
      ready: false,
      scale: SHEET_SCALE,
      complete: false,
      painted: new Set(),
      published: new Set(),
      waiters: [],
      failures: [],
      failed: false,
      frameWaiters: [],
      generation: 0,
    };
    sheetStates.set(textureKey, state);
  }
  return state;
}

function flushFrameWaiters(state: SheetState): void {
  for (let i = state.frameWaiters.length - 1; i >= 0; i--) {
    const waiter = state.frameWaiters[i];
    if (!state.complete && !waiter.poses.every((pose) => state.published.has(pose))) continue;
    state.frameWaiters.splice(i, 1);
    waiter.run();
  }
}

/** A CPU draw is not usable until publish() uploads it; only note it here. */
function notePose(state: SheetState, pose: number): void {
  state.painted.add(pose);
}

/** Call after canvasTex.refresh() uploads the current canvas to the GPU texture. */
function publishPoses(state: SheetState): void {
  for (const pose of state.painted) state.published.add(pose);
  flushFrameWaiters(state);
}

function markReady(state: SheetState): void {
  state.ready = true;
  state.failures.length = 0;
  for (const then of state.waiters.splice(0)) then();
}

function markComplete(state: SheetState): void {
  state.complete = true;
  markReady(state);
  flushFrameWaiters(state);
}

/** Whether this sheet can be shown now (painted art, or a model whose first pictures have arrived). */
export function wrestlerTextureReady(textureKey: string): boolean {
  const state = sheetStates.get(textureKey);
  return !state || state.ready;
}

// The first gym has only matched actors, so use full-resolution sprite projections on phones too.
export function wrestlerSpriteUnit(textureKey: string): number {
  return supportSpriteUnit(sheetStates.get(textureKey)?.scale ?? SHEET_SCALE);
}

/** Whether every picture on the sheet is painted, not just the first standing and walking ones. */
export function wrestlerSheetComplete(textureKey: string): boolean {
  const state = sheetStates.get(textureKey);
  return !state || state.complete;
}

/** Whether the named pictures are painted (or the whole sheet is already done). */
export function wrestlerFramesReady(textureKey: string, poses: Iterable<number>): boolean {
  const state = sheetStates.get(textureKey);
  if (!state || state.complete) return true;
  for (const pose of poses) if (!state.published.has(pose)) return false;
  return true;
}

/** Runs `then` once this sheet has usable pictures; immediately if nothing is pending. Returns a cancel. */
export function whenWrestlerTextureReady(textureKey: string, then: () => void): () => void {
  const state = sheetStates.get(textureKey);
  if (!state || state.ready) {
    then();
    return () => {};
  }
  state.waiters.push(then);
  return () => {
    const at = state.waiters.indexOf(then);
    if (at >= 0) state.waiters.splice(at, 1);
  };
}

export function waitForWrestlerTexture(textureKey: string): Promise<void> {
  return new Promise((resolve) => whenWrestlerTextureReady(textureKey, resolve));
}

/** Runs `then` once the named pictures are painted; immediately if the sheet is complete or unknown. */
export function whenWrestlerFramesReady(textureKey: string, poses: Iterable<number>, then: () => void): () => void {
  const state = sheetStates.get(textureKey);
  const wanted = [...new Set(poses)];
  if (!state || state.complete || wanted.every((pose) => state.published.has(pose))) {
    then();
    return () => {};
  }
  const waiter: FrameWaiter = { poses: wanted, run: then };
  state.frameWaiters.push(waiter);
  return () => {
    const at = state.frameWaiters.indexOf(waiter);
    if (at >= 0) state.frameWaiters.splice(at, 1);
  };
}

export function waitForWrestlerFrames(textureKey: string, poses: Iterable<number>): Promise<void> {
  return new Promise((resolve) => whenWrestlerFramesReady(textureKey, poses, resolve));
}

/** Runs `then` once every sheet named has usable pictures. Returns a cancel. */
export function whenWrestlerTexturesReady(
  textureKeys: Iterable<string>,
  then: () => void,
  failed: (key: string) => void = () => {}
): () => void {
  const pending = new Set<string>();
  for (const key of textureKeys) {
    const state = sheetStates.get(key);
    if (state?.failed) {
      failed(key);
      return () => {};
    }
    if (state && !state.ready) pending.add(key);
  }
  if (!pending.size) {
    then();
    return () => {};
  }
  let cancelled = false;
  const cancels: Array<() => void> = [];
  const cancel = () => {
    cancelled = true;
    for (const remove of cancels) remove();
  };
  for (const key of pending) {
    const state = sheetStates.get(key)!;
    const reject = () => {
      if (cancelled) return;
      cancel();
      failed(key);
    };
    state.failures.push(reject);
    cancels.push(() => {
      const i = state.failures.indexOf(reject);
      if (i >= 0) state.failures.splice(i, 1);
    });
    cancels.push(
      whenWrestlerTextureReady(key, () => {
        if (cancelled || !pending.delete(key)) return;
        if (pending.size === 0) {
          cancel();
          then();
        }
      })
    );
  }
  return cancel;
}

/** Leaving an unstarted match invalidates its generation, so no stale job can publish into a later bout. */
export function cancelWrestlerTexture(scene: Phaser.Scene, key: string): void {
  const state = sheetStates.get(key);
  if (!state || state.ready) return;
  state.cancel?.();
  state.cancel = undefined;
  state.generation++;
  state.waiters.length = 0;
  state.failures.length = 0;
  state.painted.clear();
  state.published.clear();
  if (scene.textures.exists(key)) builtLooks.delete(scene.textures.get(key));
}

/** At the next valid gym booking, keep only the selected fighters' previous full-size sheets.
 * The previous battle has shut down; no current sprite points at these inactive textures. */
export function retireGymSheets(scene: Pick<Phaser.Scene, 'textures'>, ids: readonly string[]): void {
  const keep = new Set(ids);
  if (ids.length !== 2 || keep.size !== 2 || ids.some((id) => !id)) return;
  for (const [key, state] of sheetStates) {
    if (!state.gymModel || keep.has(state.gymModel)) continue;
    state.cancel?.();
    state.generation++;
    state.waiters.length = 0;
    state.failures.length = 0;
    state.frameWaiters.length = 0;
    if (scene.textures.exists(key)) {
      builtLooks.delete(scene.textures.get(key));
      scene.textures.remove(key);
    }
    noteModelTexture(key, false);
    sheetStates.delete(key);
  }
}

/** Poses with a part that can go behind the other man get two more frames after the poses: the part, then the rest. */
/** Every different way any move cuts a pose. Each is baked into the sheet as two extra frames. */
const CUT_SETS = new Map(
  [...MOVES.values()].flatMap((m) =>
    m.keys.flatMap((k) =>
      [k.a, k.d]
        .filter((b) => b.tuck && b.p !== 'walk' && b.p !== 'run' && loopsOf(b).length)
        .map((b) => [cutId(b.p, loopsOf(b)), b] as const)
    )
  )
);
const CUT_IDS = [...CUT_SETS.keys()];
export const cutFrames = (body: { p: string; cut?: Loop[] }): [part: number, rest: number] | undefined => {
  const i = CUT_IDS.indexOf(cutId(body.p, loopsOf(body)));
  return i < 0 ? undefined : [DOLL_FRAME_COUNT + i * 2, DOLL_FRAME_COUNT + i * 2 + 1];
};
const SHEET_FRAMES = DOLL_FRAME_COUNT + CUT_IDS.length * 2;
const SHEET_H = Math.max(DOLL_SHEET_H, dollFrameOrigin(SHEET_FRAMES - 1)[1] + DOLL_FRAME_H);

/** Builds (or refreshes) a wrestler's pose sheet. Unchanged looks are not repainted. */
export function ensureWrestlerTexture(
  scene: Phaser.Scene,
  textureKey: string,
  appearance: WrestlerAppearance,
  overridePrimary?: string,
  forceRebuild = false,
  hasBelt = false,
  gym = false
): string {
  const texMgr = scene.textures;
  const state = sheetState(textureKey);
  const scale = gym ? 1 : SHEET_SCALE;
  let exists = texMgr.exists(textureKey);
  if (exists && state.scale !== scale) {
    state.cancel?.();
    texMgr.remove(textureKey);
    state.ready = false;
    exists = false;
  }
  state.scale = scale;
  state.gymModel = gym ? appearance.model : undefined;
  if (exists && !forceRebuild && !state.failed) return textureKey;

  const look = JSON.stringify([appearance, overridePrimary ?? null, hasBelt, gym]);
  const canvasTex = exists
    ? (texMgr.get(textureKey) as Phaser.Textures.CanvasTexture)
    : texMgr.createCanvas(
        textureKey,
        DOLL_SHEET_W * scale,
        (gym ? dollFrameOrigin(Math.max(...GYM_SHEET_FRAMES))[1] + DOLL_FRAME_H : SHEET_H) * scale
      );
  if (!canvasTex || builtLooks.get(canvasTex) === look) return textureKey;

  const sheet = canvasTex.getContext();
  state.cancel?.();
  state.cancel = undefined;
  const generation = ++state.generation;
  const live = () => state.generation === generation;

  if (!exists) {
    const frames = gym ? [...new Set(GYM_SHEET_FRAMES)] : Array.from({ length: SHEET_FRAMES }, (_, i) => i);
    for (const f of frames) {
      const [x, y] = dollFrameOrigin(f);
      canvasTex.add(f, 0, x * scale, y * scale, DOLL_FRAME_W * scale, DOLL_FRAME_H * scale);
    }
  }

  // Every wrestler is an OpenGame 3D character, painted from his model. No painted dolls, no stand-ins.
  const model = appearance.model;
  noteModelTexture(textureKey, true);

  state.complete = false;
  state.failed = false;
  // A different selected gym model is not ready merely because the slot had an earlier texture.
  if (gym) state.ready = false;
  state.painted.clear();
  state.published.clear();
  // A ready sheet being rebuilt keeps its old pictures on a staging canvas until the new ones are ready.
  const staging = exists && state.ready ? document.createElement('canvas') : null;
  if (staging) {
    staging.width = canvasTex.width;
    staging.height = canvasTex.height;
    staging.getContext('2d')!.drawImage(sheet.canvas, 0, 0);
  }
  const target = staging ? staging.getContext('2d')! : sheet;
  const publish = () => {
    if (!live()) return;
    if (staging) {
      sheet.clearRect(0, 0, canvasTex.width, canvasTex.height);
      sheet.drawImage(staging, 0, 0);
    }
    canvasTex.refresh();
    canvasTex.setFilter(LINEAR_FILTER);
  };
  state.cancel = paintModelSheet(model, target, {
    scale,
    gym,
    hasBelt,
    isValid: live,
    onPose: (pose) => {
      if (live()) notePose(state, pose);
    },
    onReady: () => {
      publish();
      if (!live()) return;
      publishPoses(state);
      markReady(state);
    },
    onDone: () => {
      publish();
      if (!live()) return;
      publishPoses(state);
      markComplete(state);
    },
    onFail: () => {
      if (!live()) return;
      // Never make a blank/failed sheet pass the match readiness gate.
      state.failed = true;
      state.ready = false;
      state.complete = false;
      state.waiters.length = 0;
      builtLooks.delete(canvasTex);
      for (const notify of state.failures.splice(0)) notify();
    },
  });
  builtLooks.set(canvasTex, look);
  return textureKey;
}
