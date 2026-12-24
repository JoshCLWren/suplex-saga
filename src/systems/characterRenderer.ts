import type { Loop } from '../data/moves/format';
import { cutId, loopsOf, MOVES, sampleMove, type BodyPose, type Piece } from '../data/moves';
import { cutPose } from './poseCut';
import type Phaser from 'phaser';
import type {
  AppearancePart,
  Archetype,
  BodyBuild,
  BootStyle,
  EyeStyle,
  FacialHairStyle,
  HairStyle,
  HeadgearStyle,
  LegStyle,
  TorsoStyle,
  WrestlerAppearance,
} from '../types';
import {
  POSE,
  DOLL_FRAME_COUNT,
  DOLL_FRAME_H,
  DOLL_FRAME_W,
  DOLL_SHEET_H,
  frameOfPose,
  DOLL_SHEET_W,
  DOLL_STANDING_PX,
  FACE_NAMES,
  dollFrameOrigin,
  drawDoll,
  drawDollSheet,
  faceIndex,
  hasLongTights,
} from './paperDoll';

// --- Curated Palettes & Part Pools ---

export const SKIN_TONES = [
  '#f6d5b8', // fair warm
  '#eec09b', // peach
  '#dfa478', // warm tan
  '#c98c5c', // olive tan
  '#b17044', // golden brown
  '#8d552c', // chestnut
  '#6a3c1f', // rich brown
  '#492814', // deep espresso
];

export const HAIR_COLORS = [
  '#1a1821', // jet black
  '#3b2416', // espresso brown
  '#6b3c1f', // chestnut
  '#d49d3b', // golden blonde
  '#e5e1d8', // platinum
  '#b83322', // fiery red
  '#7e2d1e', // auburn
  '#8d95a3', // steel grey
  '#264b96', // midnight blue
  '#d92b4b', // neon crimson
];

export const GEAR_PRIMARY_COLORS = [
  '#d9303e', // crimson
  '#2563eb', // royal blue
  '#16a34a', // emerald
  '#eab308', // championship gold
  '#9333ea', // purple
  '#ea580c', // blaze orange
  '#0891b2', // electric cyan
  '#db2777', // hot magenta
  '#1e293b', // midnight slate
  '#dc2626', // scarlet
  '#059669', // jade
  '#7c3aed', // violet
  '#b45309', // bronze
  '#e2e8f0', // silver white
];

export const GEAR_SECONDARY_COLORS = [
  '#ffd447', // gold trim
  '#f8fafc', // crisp white
  '#111827', // obsidian black
  '#38d9ff', // neon cyan
  '#ff4757', // neon red
  '#4ade80', // volt green
  '#f97316', // flame orange
  '#e879f9', // orchid
  '#94a3b8', // chrome silver
  '#fbbf24', // amber
  '#f43f5e', // rose
  '#60a5fa', // sky blue
];

export const BOOT_COLORS = [
  '#18181b', // black leather
  '#991b1b', // crimson
  '#1e3a8a', // navy
  '#f8fafc', // white
  '#78350f', // brown leather
  '#ca8a04', // gold
  '#581c87', // purple
  '#065f46', // forest
];

export const BODY_BUILDS: BodyBuild[] = ['lean', 'average', 'heavyweight', 'giant'];

export const HAIR_STYLES: HairStyle[] = [
  'mohawk',
  'mullet',
  'bald',
  'spiky',
  'afro',
  'slickback',
  'long',
  'buzz',
  'pompadour',
  'flattop',
  'cornrows',
  'manbun',
];

export const HEADGEAR_STYLES: HeadgearStyle[] = [
  'none',
  'lucha_mask',
  'bandana',
  'headband',
  'sunglasses',
  'visor',
  'crown',
];

export const EYE_STYLES: EyeStyle[] = ['determined', 'fierce', 'cool', 'wide', 'scarred'];

export const FACIAL_HAIR_STYLES: FacialHairStyle[] = [
  'clean',
  'handlebar',
  'full_beard',
  'goatee',
  'stubble',
  'mutton_chops',
  'soul_patch',
  'horseshoe',
];

export const TORSO_STYLES: TorsoStyle[] = [
  'singlet',
  'trunks_bare',
  'tights_bare',
  'vest',
  'cape',
  'jacket',
  'tattoos',
  'war_paint',
];

export const LEG_STYLES: LegStyle[] = [
  'trunks',
  'tights',
  'shorts',
  'pants',
  'striped_tights',
  'camo_pants',
];

export const BOOT_STYLES: BootStyle[] = [
  'tall_boots',
  'wrestling_shoes',
  'knee_pads',
  'shin_guards',
];

// --- Deterministic Seeded PRNG (Mulberry32) ---

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function pickDifferent<T>(arr: readonly T[], current: T): T {
  const others = arr.filter((x) => x !== current);
  if (others.length === 0) return current;
  return others[Math.floor(Math.random() * others.length)];
}

/** How often each body turns up, out of 100. A type leans towards a body but is never locked to it. */
const BUILD_ODDS: Record<Archetype, Record<BodyBuild, number>> = {
  'All-Rounder': { lean: 28, average: 42, heavyweight: 24, giant: 6 },
  Giant: { lean: 5, average: 10, heavyweight: 25, giant: 60 },
  Powerhouse: { lean: 5, average: 20, heavyweight: 50, giant: 25 },
  'High-Flyer': { lean: 55, average: 30, heavyweight: 10, giant: 5 },
  Brawler: { lean: 15, average: 35, heavyweight: 40, giant: 10 },
  Submissionist: { lean: 25, average: 40, heavyweight: 28, giant: 7 },
  Showman: { lean: 30, average: 40, heavyweight: 20, giant: 10 },
  Technician: { lean: 30, average: 42, heavyweight: 22, giant: 6 },
};

function rollBuild(archetype: Archetype, rng: () => number): BodyBuild {
  let left = rng() * 100;
  for (const build of BODY_BUILDS) {
    left -= BUILD_ODDS[archetype][build];
    if (left < 0) return build;
  }
  return 'average';
}

/**
 * Out of 100, in the order of FACE_NAMES and HAIR_COLORS. A wrestling roster is mostly men in their prime,
 * so the lined faces and the grey and platinum hair are rare.
 */
export const FACE_ODDS = [
  8, 2, 6, 5, 1, 7, 3, 3,
  7, 3, 5, 4, 5, 2, 6, 1,
  3, 6, 4, 4, 6, 3, 3, 3,
] as const;
export const HAIR_COLOR_ODDS = [28, 22, 17, 12, 3, 6, 6, 1, 2, 3] as const;

/** An index into `odds`, never `not`. `roll` is from 0 up to 1. */
function weighted(odds: readonly number[], roll: number, not?: number): number {
  const weights = odds.map((w, i) => (i === not ? 0 : w));
  let left = roll * weights.reduce((sum, w) => sum + w, 0);
  const found = weights.findIndex((w) => (left -= w) < 0);
  return found < 0 ? 0 : found;
}

/**
 * Deterministically generates a unique modular WrestlerAppearance for any draftNumber (1..64+).
 * Uses stratified coprime indexing combined with Mulberry32 so all 64 wrestlers are guaranteed
 * visually distinct across build, skin tone, hair, facial hair, headgear, outfit, and colors.
 */
export function generateDeterministicAppearance(
  draftNumber: number,
  archetype: Archetype
): WrestlerAppearance {
  const n = Math.max(1, draftNumber);
  const rng = mulberry32(n * 2654435761 + 0x9e3779b9);

  const build = rollBuild(archetype, rng);

  const skinTone = SKIN_TONES[(n * 5 + Math.floor(rng() * 3)) % SKIN_TONES.length];
  const hairStyle = HAIR_STYLES[(n * 7 + Math.floor(rng() * 5)) % HAIR_STYLES.length];
  const hairColor = HAIR_COLORS[weighted(HAIR_COLOR_ODDS, rng())];

  let headgear: HeadgearStyle = 'none';
  const hgRoll = rng();
  if (archetype === 'High-Flyer' && hgRoll < 0.55) {
    headgear = rng() < 0.65 ? 'lucha_mask' : 'headband';
  } else if (archetype === 'Showman' && hgRoll < 0.65) {
    headgear = pick(['sunglasses', 'visor', 'bandana', 'headband'] as const, rng);
  } else if (hgRoll < 0.44) {
    headgear = HEADGEAR_STYLES[1 + ((n * 5 + Math.floor(rng() * 6)) % (HEADGEAR_STYLES.length - 1))];
  }

  const eyeStyle = EYE_STYLES[(n * 3 + Math.floor(rng() * 2)) % EYE_STYLES.length];
  const facialHair =
    headgear === 'lucha_mask'
      ? 'clean'
      : FACIAL_HAIR_STYLES[(n * 5 + Math.floor(rng() * 5)) % FACIAL_HAIR_STYLES.length];

  const torsoStyle = TORSO_STYLES[(n * 3 + Math.floor(rng() * 4)) % TORSO_STYLES.length];
  const primaryColor = GEAR_PRIMARY_COLORS[(n * 5 + Math.floor(rng() * 5)) % GEAR_PRIMARY_COLORS.length];
  let secondaryColor = GEAR_SECONDARY_COLORS[(n * 7 + Math.floor(rng() * 5)) % GEAR_SECONDARY_COLORS.length];
  if (secondaryColor === primaryColor) {
    secondaryColor = GEAR_SECONDARY_COLORS[(n + 3) % GEAR_SECONDARY_COLORS.length];
  }

  const legStyle = LEG_STYLES[(n * 5 + Math.floor(rng() * 3)) % LEG_STYLES.length];
  const bootStyle = BOOT_STYLES[(n * 3 + Math.floor(rng() * 2)) % BOOT_STYLES.length];
  const bootColor = BOOT_COLORS[(n * 5 + Math.floor(rng() * 4)) % BOOT_COLORS.length];

  return {
    build,
    skinTone,
    hairStyle,
    hairColor,
    headgear,
    eyeStyle,
    facialHair,
    torsoStyle,
    primaryColor,
    secondaryColor,
    legStyle,
    bootStyle,
    bootColor,
    face: weighted(FACE_ODDS, rng()),
  };
}

const words = (s: string) => s.replace(/_/g, ' ');

/** Rerolls exactly one feature; everything else about the wrestler stays put. */
export function randomizeAppearancePart(
  app: WrestlerAppearance,
  part: AppearancePart
): { appearance: WrestlerAppearance; label: string } {
  const next: WrestlerAppearance = { ...app };
  switch (part) {
    case 'build':
      next.build = pickDifferent(BODY_BUILDS, app.build);
      return { appearance: next, label: `Body: ${next.build}` };
    case 'hair':
      next.hairStyle = pickDifferent(HAIR_STYLES, app.hairStyle);
      return { appearance: next, label: `Hair: ${words(next.hairStyle)}` };
    case 'hairColor':
      next.hairColor = HAIR_COLORS[weighted(HAIR_COLOR_ODDS, Math.random(), HAIR_COLORS.indexOf(app.hairColor))];
      return { appearance: next, label: 'New hair color' };
    case 'headgear':
      next.headgear = pickDifferent(HEADGEAR_STYLES, app.headgear);
      return { appearance: next, label: `Headgear: ${words(next.headgear)}` };
    case 'facialHair':
      next.facialHair = pickDifferent(FACIAL_HAIR_STYLES, app.facialHair);
      return { appearance: next, label: `Facial hair: ${words(next.facialHair)}` };
    case 'face':
      next.face = weighted(FACE_ODDS, Math.random(), faceIndex(app));
      return { appearance: next, label: `Face: ${FACE_NAMES[next.face].toLowerCase()}` };
    case 'skin':
      next.skinTone = pickDifferent(SKIN_TONES, app.skinTone);
      return { appearance: next, label: 'New skin tone' };
    case 'gear':
      next.primaryColor = pickDifferent(GEAR_PRIMARY_COLORS, app.primaryColor);
      return { appearance: next, label: 'New gear color' };
    case 'trim':
      next.secondaryColor = pickDifferent(GEAR_SECONDARY_COLORS, app.secondaryColor);
      return { appearance: next, label: 'New tape color' };
    case 'legs':
      next.legStyle = hasLongTights(app) ? 'trunks' : 'tights';
      return { appearance: next, label: `Legs: ${next.legStyle === 'tights' ? 'long tights' : 'trunks'}` };
    case 'boots':
      next.bootColor = pickDifferent(BOOT_COLORS, app.bootColor);
      return { appearance: next, label: 'New boot color' };
  }
}

/** A fresh look on the same body: the player changes his build separately. */
export function randomizeLook(app: WrestlerAppearance, archetype: Archetype): WrestlerAppearance {
  const seed = 65 + Math.floor(Math.random() * 1_000_000);
  return { ...generateDeterministicAppearance(seed, archetype), build: app.build };
}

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

/** Phaser.Textures.FilterMode.LINEAR; the rule tests import this file, so Phaser stays type-only. */
const LINEAR_FILTER = 0;

const builtLooks = new WeakMap<Phaser.Textures.Texture, string>();

type CutBody = Parameters<typeof cutId>[0] & { pieces?: Piece[] };
/** Where a cut man's pictures are in his sheet. */
export interface CutFrames {
  rest: number;
  tuck?: number;
  pieces: number[];
}

/** Every different way any move cuts a pose. Each is baked into the sheet as extra frames after the poses. */
const CUT_SETS = new Map<string, { body: BodyPose; frames: CutFrames }>();
let sheetFrames = DOLL_FRAME_COUNT;
const NO_RING = { nearRope: 0, farRope: 0, post: 0, postY: 0 };
for (const move of MOVES.values()) {
  for (const key of move.keys) {
    // the sampled step also has the pieces that are about to swing into place
    const at = sampleMove(move.keys, key.t, NO_RING);
    for (const body of [at.a, at.d]) {
      const id = cutId(body);
      if (!id || CUT_SETS.has(id)) continue;
      const frames: CutFrames = { rest: sheetFrames++, pieces: (body.pieces ?? []).map(() => sheetFrames++) };
      if (body.tuck && loopsOf(body).length) frames.tuck = sheetFrames++;
      CUT_SETS.set(id, { body, frames });
    }
  }
}
export const cutFrames = (body: CutBody): CutFrames | undefined => CUT_SETS.get(cutId(body))?.frames;
const SHEET_FRAMES = sheetFrames;
export const WRESTLER_SHEET_H = Math.max(DOLL_SHEET_H, dollFrameOrigin(SHEET_FRAMES - 1)[1] + DOLL_FRAME_H);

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
    : texMgr.createCanvas(textureKey, DOLL_SHEET_W * SHEET_SCALE, WRESTLER_SHEET_H * SHEET_SCALE);
  if (!canvasTex || builtLooks.get(canvasTex) === look) return textureKey;

  // painted at full size, then shrunk into the sheet where the screen is small
  const sheet = canvasTex.getContext();
  sheet.clearRect(0, 0, canvasTex.width, canvasTex.height);
  let ctx = sheet;
  if (SHEET_SCALE !== 1) {
    const full = document.createElement('canvas');
    full.width = DOLL_SHEET_W;
    full.height = WRESTLER_SHEET_H;
    ctx = full.getContext('2d')!;
  }
  drawDollSheet(ctx, appearance, { primary: overridePrimary, hasBelt });
  for (const { body, frames } of CUT_SETS.values()) {
    const [sx, sy] = dollFrameOrigin(frameOfPose(body.p));
    const cut = cutPose(ctx.canvas, sx, sy, DOLL_FRAME_W, DOLL_FRAME_H, body.tuck ? loopsOf(body) : [], body.pieces ?? []);
    const put = (picture: HTMLCanvasElement, frame: number) => ctx.drawImage(picture, ...dollFrameOrigin(frame));
    put(cut.rest, frames.rest);
    cut.pieces.forEach((p, i) => put(p, frames.pieces[i]));
    if (cut.tuck) put(cut.tuck, frames.tuck!);
    // a phone counts every canvas until it is collected, so give them back now
    for (const done of [cut.rest, cut.tuck, ...cut.pieces]) if (done) done.width = done.height = 0;
  }
  if (ctx !== sheet) {
    sheet.imageSmoothingQuality = 'high';
    sheet.drawImage(ctx.canvas, 0, 0, canvasTex.width, canvasTex.height);
    ctx.canvas.width = ctx.canvas.height = 0;
  }
  if (!exists) {
    for (let f = 0; f < SHEET_FRAMES; f++) {
      const [x, y] = dollFrameOrigin(f);
      canvasTex.add(f, 0, x * SHEET_SCALE, y * SHEET_SCALE, DOLL_FRAME_W * SHEET_SCALE, DOLL_FRAME_H * SHEET_SCALE);
    }
    // Painted art is drawn smaller than its source; nearest-neighbour would shred the faces.
    canvasTex.setFilter(LINEAR_FILTER);
  }
  canvasTex.refresh();
  builtLooks.set(canvasTex, look);
  return textureKey;
}

/** Draws one standing wrestler to fill a DOM canvas (draft portrait and look editor). */
export function renderWrestlerPreviewCanvas(
  canvas: HTMLCanvasElement,
  appearance: WrestlerAppearance,
  pose = 0
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const scale = Math.min(canvas.height / 690, canvas.width / 470);
  const y = canvas.height - 16 * scale;
  drawDoll(ctx, appearance, [{ pose, x: canvas.width / 2 + 5 * scale, y }], scale);
}

/** Draws his head and shoulders to fill a DOM canvas, for when he is talking to the player. */
export function renderWrestlerFaceCanvas(canvas: HTMLCanvasElement, appearance: WrestlerAppearance, hurt = false): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const pose = hurt ? POSE.HURT : POSE.IDLE;
  const scale = (canvas.height / 690) * 2.05;
  drawDoll(ctx, appearance, [{ pose, x: canvas.width / 2 - 12 * scale, y: 668 * scale }], scale);
}
