// Builds each wrestler's pose sheet: painted art at once, 3D models as their pictures arrive.
import type { Loop } from '../data/moves/format';
import { cutId, loopsOf, MOVES, type BodyPose } from '../data/moves';
import { cutFrame } from './poseCut';
import type Phaser from 'phaser';
import type { WrestlerAppearance } from '../types';
import {
  DOLL_FRAME_COUNT,
  DOLL_FRAME_H,
  DOLL_FRAME_W,
  DOLL_SHEET_H,
  frameOfPose,
  DOLL_SHEET_W,
  DOLL_STANDING_PX,
  dollFrameOrigin,
  drawDollSheet,
} from './paperDoll';
import { paintModelSheet } from '../scenes/three/modelSheet';
import { noteModelTexture } from '../scenes/three/hands';

/**
 * A phone keeps half-size sheets. A battle royal needs fifteen, and at full size they are more picture
 * memory than a phone browser allows, so it closes the game. Half size is still about what the screen shows.
 */
function sheetScale(): number {
  return typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 600 ? 0.5 : 1;
}
export const SHEET_SCALE = sheetScale();

/** Sprite scale that makes a standing wrestler as tall as the old 118px frame did at scale 1. */
export const WRESTLER_SPRITE_UNIT = 118 / DOLL_STANDING_PX / sheetScale();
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

interface SheetState {
  ready: boolean;
  complete: boolean;
  waiters: Array<() => void>;
  generation: number;
  cancel?: () => void;
}
const sheetStates = new Map<string, SheetState>();

function sheetState(textureKey: string): SheetState {
  let state = sheetStates.get(textureKey);
  if (!state) {
    state = { ready: false, complete: false, waiters: [], generation: 0 };
    sheetStates.set(textureKey, state);
  }
  return state;
}

function markReady(state: SheetState): void {
  state.ready = true;
  for (const then of state.waiters.splice(0)) then();
}

function markComplete(state: SheetState): void {
  state.complete = true;
  markReady(state);
}

/** Whether this sheet can be shown now (painted art, or a model whose first pictures have arrived). */
export function wrestlerTextureReady(textureKey: string): boolean {
  const state = sheetStates.get(textureKey);
  return !state || state.ready;
}

/** Whether every picture on the sheet is painted, not just the first standing and walking ones. */
export function wrestlerSheetComplete(textureKey: string): boolean {
  const state = sheetStates.get(textureKey);
  return !state || state.complete;
}

/** Runs `then` once this sheet has usable pictures; immediately if nothing is pending. */
export function whenWrestlerTextureReady(textureKey: string, then: () => void): void {
  const state = sheetStates.get(textureKey);
  if (!state || state.ready) {
    then();
    return;
  }
  state.waiters.push(then);
}

export function waitForWrestlerTexture(textureKey: string): Promise<void> {
  return new Promise((resolve) => whenWrestlerTextureReady(textureKey, resolve));
}

/** Runs `then` once every sheet named has usable pictures. */
export function whenWrestlerTexturesReady(textureKeys: Iterable<string>, then: () => void): void {
  const pending = new Set<string>();
  for (const key of textureKeys) {
    const state = sheetStates.get(key);
    if (state && !state.ready) pending.add(key);
  }
  if (!pending.size) {
    then();
    return;
  }
  let left = pending.size;
  for (const key of pending) {
    whenWrestlerTextureReady(key, () => {
      if (!pending.delete(key)) return;
      if (--left === 0) then();
    });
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

function drawDollToSheet(
  sheet: CanvasRenderingContext2D,
  canvasTex: Phaser.Textures.CanvasTexture,
  appearance: WrestlerAppearance,
  overridePrimary: string | undefined,
  hasBelt: boolean
): void {
  // painted at full size, then shrunk into the sheet where the screen is small
  let ctx = sheet;
  if (SHEET_SCALE !== 1) {
    const full = document.createElement('canvas');
    full.width = DOLL_SHEET_W;
    full.height = SHEET_H;
    ctx = full.getContext('2d')!;
  }
  sheet.clearRect(0, 0, canvasTex.width, canvasTex.height);
  drawDollSheet(ctx, appearance, { primary: overridePrimary, hasBelt });
  for (const body of CUT_SETS.values()) {
    const [sx, sy] = dollFrameOrigin(frameOfPose(body.p as BodyPose['p']));
    const cut = cutFrame(ctx.canvas, sx, sy, DOLL_FRAME_W, DOLL_FRAME_H, loopsOf(body));
    cutFrames(body)!.forEach((f, i) => ctx.drawImage(i ? cut.rest : cut.part, ...dollFrameOrigin(f)));
    // a phone counts every canvas until it is collected, so give them back now
    for (const done of [cut.part, cut.rest]) done.width = done.height = 0;
  }
  if (ctx !== sheet) {
    sheet.imageSmoothingQuality = 'high';
    sheet.drawImage(ctx.canvas, 0, 0, canvasTex.width, canvasTex.height);
    ctx.canvas.width = ctx.canvas.height = 0;
  }
  canvasTex.refresh();
  // Painted art is drawn smaller than its source; nearest-neighbour would shred the faces. After the
  // refresh, which puts the filter back to nearest.
  canvasTex.setFilter(LINEAR_FILTER);
}

/** Builds (or refreshes) a wrestler's pose sheet. Unchanged looks are not repainted. */
export function ensureWrestlerTexture(
  scene: Phaser.Scene,
  textureKey: string,
  appearance: WrestlerAppearance,
  overridePrimary?: string,
  forceRebuild = false,
  hasBelt = false
): string {
  const texMgr = scene.textures;
  const exists = texMgr.exists(textureKey);
  if (exists && !forceRebuild) return textureKey;

  const look = JSON.stringify([appearance, overridePrimary ?? null, hasBelt]);
  const canvasTex = exists
    ? (texMgr.get(textureKey) as Phaser.Textures.CanvasTexture)
    : texMgr.createCanvas(textureKey, DOLL_SHEET_W * SHEET_SCALE, SHEET_H * SHEET_SCALE);
  if (!canvasTex || builtLooks.get(canvasTex) === look) return textureKey;

  const sheet = canvasTex.getContext();
  const state = sheetState(textureKey);
  state.cancel?.();
  state.cancel = undefined;
  const generation = ++state.generation;
  const live = () => state.generation === generation;

  if (!exists) {
    for (let f = 0; f < SHEET_FRAMES; f++) {
      const [x, y] = dollFrameOrigin(f);
      canvasTex.add(f, 0, x * SHEET_SCALE, y * SHEET_SCALE, DOLL_FRAME_W * SHEET_SCALE, DOLL_FRAME_H * SHEET_SCALE);
    }
  }

  // street clothes and uniforms are still the painted ones
  const model = appearance.outfit ? undefined : appearance.model;
  noteModelTexture(textureKey, Boolean(model));

  if (model) {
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
      scale: SHEET_SCALE,
      hasBelt,
      isValid: live,
      onReady: () => {
        publish();
        if (live()) markReady(state);
      },
      onDone: () => {
        publish();
        if (live()) markComplete(state);
      },
      onFail: () => {
        if (!live()) return;
        // No 3D picture: fall back to the painted doll rather than leaving an invisible man.
        noteModelTexture(textureKey, false);
        drawDollToSheet(sheet, canvasTex, appearance, overridePrimary, hasBelt);
        markComplete(state);
      },
    });
  } else {
    drawDollToSheet(sheet, canvasTex, appearance, overridePrimary, hasBelt);
    markComplete(state);
  }
  builtLooks.set(canvasTex, look);
  return textureKey;
}
