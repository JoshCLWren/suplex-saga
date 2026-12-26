import { POSE_NAMES } from '../data/moves/format';
import type { FacialHairStyle, HairStyle, HeadgearStyle, WrestlerAppearance, Outfit } from '../types';

/**
 * Paper-doll wrestler renderer. Painted layers from assets/sprites/doll (cut by scripts/build-doll.py)
 * are tinted per wrestler and stacked: neck-anchored head behind a body pose.
 */

const CELL = 384; // source cell; painted at 768, so anchors below are in 768 units
const BUILDS = ['lean', 'average', 'heavyweight', 'giant'] as const;
type Build = (typeof BUILDS)[number];

/** Outfits are painted over one build's poses, so they share its neck positions. */
const OUTFIT_BUILD: Record<Outfit, Build> = { fan: 'average', cop: 'heavyweight', banker: 'heavyweight', grocer: 'average' };

export const DOLL_ASSETS: ReadonlyArray<readonly [key: string, url: string]> = [
  ...[...BUILDS, ...(Object.keys(OUTFIT_BUILD) as Outfit[])].flatMap((b) => [
    [`doll_body_${b}`, `assets/sprites/doll/body_${b}.webp`] as const,
    [`doll_mask_${b}`, `assets/sprites/doll/body_${b}_mask.png`] as const,
  ]),
  ['doll_faces', 'assets/sprites/doll/faces.webp'],
  ['doll_brows', 'assets/sprites/doll/brows.webp'],
  ['doll_hair', 'assets/sprites/doll/hair.webp'],
  ['doll_beards', 'assets/sprites/doll/beards.webp'],
  ['doll_gear', 'assets/sprites/doll/gear.webp'],
  ['doll_backs', 'assets/sprites/doll/backs.webp'],
  ['doll_cap', 'assets/sprites/doll/cap_cop.webp'],
  // the vertical suplex: both men painted together, in layers (scripts/build-pairs.py)
  ...BUILDS.flatMap((b) => ['a', 'b', 'front'].flatMap((role) => [
    [`pair_suplex_${role}_${b}`, `assets/sprites/pairs/suplex_${role}_${b}.webp`] as const,
    [`pair_suplex_${role}_${b}_mask`, `assets/sprites/pairs/suplex_${role}_${b}_mask.png`] as const,
  ])),
];

/** A man off the street: T-shirt and jeans, the shirt in his own colour. */
export function dressedAsFan(a: WrestlerAppearance): WrestlerAppearance {
  return { ...a, outfit: 'fan', build: OUTFIT_BUILD.fan };
}

/** The bank manager, in a suit with money coming out of its pockets. */
export function dressedAsBanker(a: WrestlerAppearance): WrestlerAppearance {
  return { ...a, outfit: 'banker', build: OUTFIT_BUILD.banker, headgear: 'none' };
}

export function dressedAsGrocer(a: WrestlerAppearance): WrestlerAppearance {
  return { ...a, outfit: 'grocer', build: OUTFIT_BUILD.grocer, headgear: 'none' };
}

/** A police officer: uniform and cap. His face and skin stay his own. */
export function dressedAsCop(a: WrestlerAppearance): WrestlerAppearance {
  return { ...a, outfit: 'cop', build: OUTFIT_BUILD.cop, headgear: 'police_cap', hairStyle: 'buzz' };
}

/** Frame numbers used with sprite.setFrame(). 0-7 keep the meaning they had before painted art. */
export const POSE = {
  IDLE: 0,
  WALK_1: 1,
  WALK_2: 2,
  STRIKE: 3,
  OVERHEAD: 4,
  HURT: 5,
  EXHAUSTED: 6,
  TAUNT: 7,
  REACH: 8,
  WAIST_LOCK: 9,
  BRIDGE: 10,
  UPSIDE_DOWN: 11,
  KICK: 12,
  AIRBORNE: 13,
  FLAT: 14,
  COVER: 15,
  BACK: 16,
  SIT_PULL: 17,
  BELLY_PULLED: 18,
  CLOTHESLINE: 19,
  WIND_UP: 20,
  SWING: 21,
  HEADLOCK: 22,
  SIT: 23,
  THROWN: 24,
  HANG: 25,
  CLING: 26,
  HEAVE: 27,
  DRINK: 28,
  TAG: 29,
  HOOK: 30,
  SPOT: 31,
  /** Upright with his feet together: waiting on the apron, or standing by. */
  STAND: 32,
  /** First of the German suplex poses: A1-A4 then D1-D4. */
  GERMAN: 33,
  /** A1-A4 without the near arm, and that arm alone, drawn over the man being held. */
  GERMAN_BODY: 41,
  GERMAN_ARM: 45,
  /** The vertical suplex, laid out like the German: A1-A4, D1-D4, A1-A4 without the near arm, those arms. */
  SUPLEX: 49,
  /** Four steps of the walk, then four of the run. Only the four wrestler builds have them painted. */
  CYCLE: 61,
  RUN: 65,
  /** Four breaths of the idle stance, cut after the run. */
  BREATH: 69,
  /** Face down, slapping the mat: hand high, halfway, flat on the mat, lifting. */
  TAP: 73,
  /** The DDT: four stages for the man doing it, then four for the man taking it. */
  DDT: 77,
} as const;

export const WALK_STEPS = 4;
/** The fourth painting draws his feet in, so it is left out of the loop. */
const BREATHS = [0, 1, 2, 1] as const;
const BREATH_MS = 340;
export const breathFrame = (now: number, phase: number): number => POSE.BREATH + BREATHS[Math.floor(now / BREATH_MS + phase) % BREATHS.length];
/** Is he just standing there, on the idle pose or part way through a breath? */
export const isStanding = (frame: number): boolean => frame === POSE.IDLE || (frame >= POSE.BREATH && frame < POSE.BREATH + WALK_STEPS);
/** The walking or running frame for this many steps taken. */
export const walkFrame = (step: number): number => POSE.CYCLE + (Math.floor(step) % WALK_STEPS);
export const runFrame = (step: number): number => POSE.RUN + (Math.floor(step) % WALK_STEPS);

const PAINTED_MOVES = [['ger_', POSE.GERMAN], ['sup_', POSE.SUPLEX], ['walk_', POSE.CYCLE], ['run_', POSE.RUN], ['ddt_', POSE.DDT]] as const;
/** The sheet frame that shows a named pose. */
export function frameOfPose(pose: (typeof POSE_NAMES)[number]): number {
  const painted = PAINTED_MOVES.find(([prefix]) => pose.startsWith(prefix));
  return painted ? painted[1] + POSE_NAMES.indexOf(pose) - POSE_NAMES.findIndex((p) => p.startsWith(painted[0])) : POSE_NAMES.indexOf(pose);
}

const POSE_TO_CELL = [0, 1, 12, 2, 4, 13, 14, 7, 3, 8, 9, 10, 11, 5, 6, 15, 16, 17, 18, 19, 20, 21, 22, 23,
  24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
  41, 42, 43, 44, 45, 46, 47, 48,
  49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60];
/** The walk and run are cut after everything else on a body sheet, which is further along for the average build. */
const WALK_CELL: Record<Build, number> = { lean: 33, average: 61, heavyweight: 33, giant: 33 };

type Neck = readonly [x: number, y: number, angle: number];
/** Neck stump and head tilt (degrees, clockwise) for each body cell. */
const NECKS: Record<Build, readonly Neck[]> = {
  lean: [
    [400, 250, 0], [395, 230, 0], [375, 255, 5], [410, 270, 15], [375, 235, 0], [210, 250, -60],
    [115, 575, -90], [385, 210, 0], [410, 250, 12], [245, 570, -140], [395, 640, 180], [225, 220, -18],
    [460, 245, 12], [270, 225, -20], [445, 365, 40], [580, 540, 70],
    [392, 184, 0], [252, 300, -20], [552, 356, 5], [396, 236, 5], [388, 228, 0], [304, 220, 5], [448, 250, 15],
    [268, 388, -5],
    [204, 268, -32], [388, 226, 0], [328, 230, -5], [406, 284, 15], [370, 212, -12], [372, 226, 5], [366, 240, 8], [398, 242, 5],
    [405, 220, 0],
  ],
  average: [
    [412, 234, 0], [392, 206, 0], [396, 230, 5], [440, 280, 20], [370, 212, 0], [610, 348, 110],
    [108, 564, -90], [388, 188, 0], [410, 250, 12], [230, 540, -130], [390, 630, 180], [235, 215, -18],
    [465, 245, 12], [320, 235, -18], [455, 365, 40], [595, 555, 70],
    [388, 190, 0], [232, 305, -20], [616, 372, 5], [368, 220, 5], [368, 224, 0], [292, 224, 5], [432, 240, 15],
    [296, 392, -5],
    [244, 326, -30], [388, 220, 0], [354, 224, 0], [404, 282, 15], [374, 196, -12], [370, 226, 5], [378, 234, 8], [362, 226, 5],
    [405, 214, 0],
    // German suplex
    [370, 244, 5], [380, 273, 8], [288, 285, -45], [188, 656, -110],
    [339, 244, 5], [310, 266, 5], [309, 695, 165], [205, 683, -100],
    // A1-A4 without the near arm
    [370, 244, 5], [380, 273, 8], [288, 285, -45], [188, 656, -110],
  ],
  heavyweight: [
    [405, 255, 0], [390, 225, 0], [385, 245, 5], [440, 300, 20], [370, 220, 0], [590, 355, 110],
    [120, 570, -90], [390, 195, 0], [420, 255, 12], [185, 628, -100], [395, 640, 180], [240, 225, -18],
    [465, 240, 12], [310, 225, -18], [430, 355, 40], [575, 530, 70],
    [404, 212, 0], [244, 320, -20], [624, 396, 5], [396, 224, 5], [360, 224, 0], [288, 216, 5], [452, 232, 12],
    [280, 404, -5],
    [244, 326, -30], [388, 220, 0], [354, 224, 0], [404, 282, 15], [374, 196, -12], [370, 226, 5], [378, 234, 8], [362, 226, 5],
    [408, 216, 0],
  ],
  giant: [
    [380, 175, 0], [375, 170, 0], [370, 190, 5], [410, 240, 15], [375, 185, 0], [125, 280, -75],
    [85, 625, -90], [385, 165, 0], [400, 185, 12], [230, 470, -140], [390, 665, 180], [200, 185, -18],
    [470, 195, 12], [255, 185, -18], [455, 365, 40], [570, 555, 70],
    [384, 168, 0], [188, 380, -30], [664, 532, 50], [356, 192, 5], [348, 208, 0], [296, 200, 5], [444, 220, 15],
    [264, 392, -5],
    [244, 326, -30], [388, 220, 0], [354, 224, 0], [404, 282, 15], [374, 196, -12], [370, 226, 5], [378, 234, 8], [362, 226, 5],
    [398, 150, 0],
  ],
};
// Vertical suplex: the attacker's six stages, then the other man's.
const SUPLEX_NECKS: readonly Neck[] = [
  [408, 278, 15], [362, 300, 15], [362, 218, 0], [380, 212, 0], [250, 395, -50], [225, 655, -90],
  [450, 390, 70], [425, 350, 70], [536, 483, 120], [371, 588, 180], [199, 340, -95], [230, 643, -90],
];
const averageNecks = NECKS.average as Neck[];
SUPLEX_NECKS.forEach((neck, i) => {
  averageNecks[POSE.SUPLEX + i] = neck;
});
/** Neck stumps of the four walking steps, then the four running ones. */
const WALK_NECKS: Record<Build, readonly Neck[]> = {
  lean: [[395, 229, 0], [395, 200, 0], [395, 229, 0], [395, 226, 0],
    [395, 218, 0], [395, 215, 0], [395, 224, 0], [395, 215, 0],
    [395, 230, 0], [360, 208, 0], [350, 205, 0], [375, 235, 0],
    [587, 538, 35], [590, 538, 35], [585, 543, 35], [587, 538, 35],
    [416, 256, 10], [288, 232, -30], [188, 300, -45], [96, 610, -100], [452, 382, 70], [486, 288, 45], [580, 312, 50], [422, 586, 140]],
  average: [[392, 225, 0], [392, 196, 0], [392, 225, 0], [392, 215, 0],
    [392, 237, 0], [392, 209, 0], [392, 242, 0], [392, 233, 0],
    [392, 220, 0], [369, 214, 0], [360, 211, 0], [381, 223, 0],
    [595, 533, 35], [593, 535, 35], [590, 540, 35], [592, 535, 35],
    [416, 256, 10], [288, 232, -30], [188, 300, -45], [96, 610, -100], [452, 382, 70], [486, 288, 45], [580, 312, 50], [422, 586, 140]],
  heavyweight: [[390, 225, 0], [390, 211, 0], [390, 225, 0], [390, 214, 0],
    [390, 220, 0], [390, 219, 0], [390, 227, 0], [390, 219, 0],
    [390, 220, 0], [371, 214, 0], [367, 208, 0], [397, 235, 0],
    [570, 538, 35], [568, 536, 35], [565, 551, 35], [570, 545, 35],
    [416, 256, 10], [288, 232, -30], [188, 300, -45], [96, 610, -100], [452, 382, 70], [486, 288, 45], [580, 312, 50], [422, 586, 140]],
  giant: [[375, 169, 0], [375, 158, 0], [375, 169, 0], [375, 164, 0],
    [375, 197, 0], [375, 167, 0], [375, 205, 0], [375, 194, 0],
    [375, 155, 0], [371, 157, 0], [372, 149, 0], [386, 174, 0],
    [585, 528, 35], [590, 533, 35], [585, 548, 35], [587, 533, 35],
    [420, 210, 10], [282, 186, -30], [160, 264, -45], [56, 596, -100], [478, 352, 70], [492, 242, 45], [604, 272, 50], [428, 598, 140]],
};
for (const build of Object.keys(WALK_NECKS) as Build[]) {
  WALK_NECKS[build].forEach((neck, i) => {
    (NECKS[build] as Neck[])[WALK_CELL[build] + i] = neck;
  });
}
/** Clothed staff have their walk and run after their other cells: neck stumps, walk then run. */
const OUTFIT_WALK_CELL = 33;
const OUTFIT_WALK_NECKS: Record<Outfit, readonly Neck[]> = {
  fan: [[379, 233, 0], [379, 205, 0], [379, 232, 0], [379, 230, 0], [379, 222, 0], [379, 219, 0], [379, 228, 0], [379, 219, 0]],
  cop: [[378, 225, 0], [378, 195, 0], [378, 226, 0], [378, 215, 0], [378, 237, 0], [378, 209, 0], [378, 242, 0], [378, 233, 0]],
  banker: [[377, 233, 0], [377, 205, 0], [377, 232, 0], [377, 230, 0], [377, 226, 0], [377, 221, 0], [377, 229, 0], [377, 223, 0]],
  grocer: [[378, 225, 0], [378, 197, 0], [378, 225, 0], [378, 216, 0], [378, 236, 0], [378, 209, 0], [378, 242, 0], [378, 234, 0]],
};
const FLOOR_Y: Record<Build, number> = { lean: 720, average: 720, heavyweight: 720, giant: 738 };
/** Giants are painted taller; frames are normalised and the scenes apply each wrestler's height. */
const BUILD_SCALE: Record<Build, number> = { lean: 1, average: 1, heavyweight: 1, giant: 0.88 };
/** Poses with an arm held in front of the face: the body goes over the head. Everywhere else the head is on top. */
const ARM_OVER_HEAD = new Set([27, 51]);
/** Poses painted from behind: we see the back of the head, with the hair falling over the back. */
const FROM_BEHIND = new Set([16]);
/** The last sheet painted giants at everybody else's size, so those cells are not shrunk. */
const GIANT_AS_AVERAGE_FROM = 24;
/** Nudges (painted px) that keep long or inverted poses inside their frame. */
const CELL_SHIFT: Partial<Record<number, readonly [number, number]>> = { 6: [64, 0], 10: [0, -84], 39: [0, -140], 50: [0, -31], 51: [0, -14], 52: [0, -11], 53: [0, -43], 55: [0, -24], 58: [0, -40] };
export const HEAD_SCALE = 0.31;
const HEAD_NECK_X = 420;
const HEAD_NECK_Y = 525;
const BACK_NECK_X = 374;
const BACK_NECK_Y = 590;
const HEAD_PX = 192;

export const DOLL_FRAME_W = 256;
export const DOLL_FRAME_H = 224;
export const DOLL_FRAME_COUNT = 85;
/** Feet to crown of a standing wrestler inside a frame. */
export const DOLL_STANDING_PX = 184;
const FRAME_FEET_Y = 220;
const FRAME_SCALE = 0.3;

const HAIR_CELL: Partial<Record<HairStyle, number>> = {
  mohawk: 0, mullet: 1, afro: 2, spiky: 3, slickback: 4, long: 5, buzz: 6, pompadour: 7,
  flattop: 8, cornrows: 9, manbun: 10,
};
const BEARD_CELL: Partial<Record<FacialHairStyle, number>> = {
  handlebar: 0, full_beard: 1, goatee: 2, stubble: 3, mutton_chops: 4, soul_patch: 5, horseshoe: 6,
};
const GEAR_CELL: Partial<Record<HeadgearStyle, number>> = {
  lucha_mask: 0, bandana: 1, headband: 2, sunglasses: 3, visor: 4, crown: 5,
};
/** Saves made before faces were a choice pick one from the old eye style. */
const FACE_FOR_EYES = { determined: 0, fierce: 7, cool: 5, wide: 2, scarred: 6 } as const;
export const FACE_NAMES = [
  'Hero jaw', 'Gaunt', 'Round', 'Broken nose', 'Old veteran', 'Pretty boy', 'Scarred', 'Heavy brow',
  'Farm boy', 'Long face', 'Boxer', 'Hawk nose', 'Baby face', 'Sharp eyes', 'Cleft chin', 'Droopy eyes',
  'Wild grin', 'Smirk', 'Bulldog', 'Deep set', 'Freckled', 'Crooked nose', 'Brute', 'Stern',
] as const;

export function faceIndex(a: WrestlerAppearance): number {
  return a.face !== undefined && a.face >= 0 && a.face < FACE_NAMES.length
    ? Math.floor(a.face)
    : FACE_FOR_EYES[a.eyeStyle] ?? 0;
}

type Rgb = readonly [number, number, number];
// The painted skin differs from picture to picture. Each is measured (median of its skin pixels) and
// divided out, so a face and the body under it come to the same tone.
const BODY_SKIN_REF: Rgb = [238, 163, 115];
const BACK_SKIN_REF: Rgb = [249, 176, 120];
const OUTFIT_SKIN_REF: Record<Outfit, Rgb> = {
  fan: [235, 157, 111],
  cop: [229, 150, 104],
  banker: [214, 130, 96],
  grocer: [228, 144, 101],
};
// A little under each face's measured tone, which brings it up to the lit chest below it.
const FACE_SKIN_REF: readonly Rgb[] = [
  [233, 162, 114], [226, 147, 104], [235, 161, 113], [220, 138, 98],
  [214, 137, 97], [235, 164, 115], [230, 154, 109], [220, 136, 96],
  [232, 168, 118], [231, 164, 113], [221, 146, 101], [227, 155, 105],
  [235, 165, 115], [229, 170, 119], [232, 163, 112], [217, 144, 101],
  [223, 149, 105], [229, 164, 115], [227, 155, 107], [223, 150, 107],
  [233, 171, 121], [227, 152, 104], [227, 151, 105], [230, 161, 110],
];
const HAIR_REF: Rgb = [112, 64, 34];
const GOLD: Rgb = [255, 205, 60];
const REGION = { LEG: 80, TRUNKS: 120, BOOTS: 160, TAPE: 200, PAINTED: 240 } as const;

const images = new Map<string, CanvasImageSource>();
const cells = new Map<string, ImageData>();

export function registerDollImage(key: string, image: CanvasImageSource): void {
  images.set(key, image);
}

export function dollImage(key: string): CanvasImageSource | undefined {
  return images.get(key);
}

export function dollReady(): boolean {
  return DOLL_ASSETS.every(([key]) => images.has(key));
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext('2d', { willReadFrequently: true })!];
}

/** One source cell resampled to `size` and cached, so each wrestler only pays for tinting. */
function readCell(key: string, index: number, columns: number, size: number): ImageData {
  const id = `${key}:${index}:${size}`;
  let data = cells.get(id);
  if (!data) {
    const [canvas, ctx] = makeCanvas(size);
    ctx.imageSmoothingEnabled = !key.startsWith('doll_mask');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      images.get(key)!,
      (index % columns) * CELL, Math.floor(index / columns) * CELL, CELL, CELL,
      0, 0, size, size
    );
    data = ctx.getImageData(0, 0, size, size);
    canvas.width = canvas.height = 0;
    cells.set(id, data);
  }
  return data;
}

function hexRgb(hex: string): Rgb {
  const v = parseInt(hex.replace('#', ''), 16);
  return Number.isFinite(v) ? [(v >> 16) & 255, (v >> 8) & 255, v & 255] : [200, 60, 60];
}

/** Paint `color` at a brightness where 1 is the lit base tone; above 1 heads for white. */
function shade(d: Uint8ClampedArray, i: number, color: Rgb, light: number): void {
  const over = Math.max(0, light - 1) * 0.6;
  const lit = Math.min(1, light);
  // Lift near-black gear a little so painted folds and laces stay readable.
  for (let c = 0; c < 3; c++) {
    const base = Math.max(color[c], 34);
    d[i + c] = base * lit + (255 - base) * over;
  }
}

function multiply(d: Uint8ClampedArray, i: number, color: Rgb, ref: Rgb): void {
  for (let c = 0; c < 3; c++) d[i + c] = (d[i + c] * color[c]) / ref[c];
}

const LONG_LEGS = new Set(['tights', 'pants', 'striped_tights', 'camo_pants']);

export function hasLongTights(a: WrestlerAppearance): boolean {
  return LONG_LEGS.has(a.legStyle);
}

/** Gives painted bare skin and gear the wrestler's own colours; the mask says which is which. */
export function tintByRegion(d: Uint8ClampedArray, mask: Uint8ClampedArray, a: WrestlerAppearance, primary: string, skinRef: Rgb): void {
  const skin = hexRgb(a.skinTone);
  const main = hexRgb(primary);
  const trim = hexRgb(a.secondaryColor);
  const boots = hexRgb(a.bootColor);
  const longLegs = hasLongTights(a);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const region = mask[i];
    if (region === REGION.PAINTED) continue;
    if (region === REGION.TRUNKS) shade(d, i, main, d[i] / 212);
    else if (region === REGION.BOOTS) shade(d, i, boots, d[i] / 205);
    else if (region === REGION.TAPE) shade(d, i, trim, d[i] / 205);
    else if (region === REGION.LEG && longLegs) {
      shade(d, i, main, (d[i] + d[i + 1] + d[i + 2]) / 560);
    } else multiply(d, i, skin, skinRef);
  }
}

function paintBody(
  a: WrestlerAppearance,
  cell: number,
  size: number,
  primary: string,
  hasBelt: boolean
): HTMLCanvasElement {
  const body = a.outfit ?? a.build;
  const art = readCell(`doll_body_${body}`, cell, 8, size);
  const mask = readCell(`doll_mask_${body}`, cell, 8, size).data;
  const [canvas, ctx] = makeCanvas(size);
  const out = ctx.createImageData(size, size);
  out.data.set(art.data);
  const d = out.data;
  tintByRegion(d, mask, a, primary, a.outfit ? OUTFIT_SKIN_REF[a.outfit] : BODY_SKIN_REF);
  if (hasBelt) {
    const depth = Math.max(4, Math.round(size * 0.036));
    for (let x = 0; x < size; x++) {
      let left = depth;
      for (let y = 0; y < size && left > 0; y++) {
        const i = (y * size + x) * 4;
        if (mask[i] !== REGION.TRUNKS || d[i + 3] === 0) continue;
        shade(d, i, GOLD, art.data[i] / 190);
        left--;
      }
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

const BACK_HAIR_FIRST = 1; // same order as HAIR_CELL
const BACK_GEAR_CELL: Partial<Record<HeadgearStyle, number>> = { lucha_mask: 12, bandana: 13, headband: 14, visor: 15 };

export function paintHead(a: WrestlerAppearance, primary: string, behind = false): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(HEAD_PX);
  const [layer, layerCtx] = makeCanvas(HEAD_PX);
  const skin = hexRgb(a.skinTone);
  const hairColor = hexRgb(a.hairColor);

  const add = (key: string, cell: number, columns: number, tint: (d: Uint8ClampedArray, i: number) => void) => {
    const src = readCell(key, cell, columns, HEAD_PX);
    const img = layerCtx.createImageData(HEAD_PX, HEAD_PX);
    img.data.set(src.data);
    for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] > 0) tint(img.data, i);
    layerCtx.putImageData(img, 0, 0);
    ctx.drawImage(layer, 0, 0);
  };
  const hairTint = (d: Uint8ClampedArray, i: number) =>
    shade(d, i, hairColor, (d[i] * 0.5 + d[i + 1] * 0.35 + d[i + 2] * 0.15) / (HAIR_REF[0] * 0.5 + HAIR_REF[1] * 0.35 + HAIR_REF[2] * 0.15));

  const main = hexRgb(primary);
  const trim = hexRgb(a.secondaryColor);
  const masked = a.headgear === 'lucha_mask';
  const covered = masked || (a.headgear === 'bandana' && a.hairStyle !== 'long' && a.hairStyle !== 'mullet');
  const hair = HAIR_CELL[a.hairStyle];
  const dye = (d: Uint8ClampedArray, i: number) => {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    if (r > 70 && g < r * 0.5 && b < r * 0.5) shade(d, i, main, r / 215);
    else if (masked && Math.min(r, g, b) > 120) shade(d, i, trim, (r + g + b) / 690);
  };

  if (behind) {
    add('doll_backs', 0, 8, (d, i) => multiply(d, i, skin, BACK_SKIN_REF));
    if (hair !== undefined && !covered) add('doll_backs', BACK_HAIR_FIRST + hair, 8, hairTint);
    const back = BACK_GEAR_CELL[a.headgear];
    if (back !== undefined) add('doll_backs', back, 8, a.headgear === 'visor' ? () => {} : dye);
    return canvas;
  }

  const face = faceIndex(a);
  add('doll_faces', face, 8, (d, i) => multiply(d, i, skin, FACE_SKIN_REF[face]));
  add('doll_brows', face, 8, hairTint);

  const beard = BEARD_CELL[a.facialHair];
  if (beard !== undefined && !masked) add('doll_beards', beard, 7, hairTint);
  if (hair !== undefined && !covered) add('doll_hair', hair, 11, hairTint);

  if (a.headgear === 'police_cap') add('doll_cap', 0, 1, () => {});

  const gear = GEAR_CELL[a.headgear];
  if (gear !== undefined) add('doll_gear', gear, 6, gear <= 2 ? dye : () => {});
  layer.width = layer.height = 0;
  return canvas;
}

export interface DollOptions {
  primary?: string;
  hasBelt?: boolean;
}

/** Draw poses with the feet of each at (feetX(n), feetY). `scale` is output pixels per painted pixel. */
export function drawDoll(
  ctx: CanvasRenderingContext2D,
  appearance: WrestlerAppearance,
  poses: ReadonlyArray<{ pose: number; x: number; y: number; clip?: readonly [x: number, y: number, w: number, h: number] }>,
  scale: number,
  options: DollOptions = {}
): void {
  if (!dollReady()) return;
  const primary = options.primary ?? appearance.primaryColor;
  const build: Build = appearance.build;
  const headScale = scale * BUILD_SCALE[build];
  const size = headScale * 768 > CELL * 0.62 ? CELL : Math.round(CELL * 0.6);
  const front = paintHead(appearance, primary);
  const back = poses.some(({ pose }) => FROM_BEHIND.has(POSE_TO_CELL[pose])) ? paintHead(appearance, primary, true) : front;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  for (const { pose, x, y, clip } of poses) {
    // only the plain average sheet has the poses painted after STAND; the others stand
    const step = pose - POSE.CYCLE;
    // clothed staff have no breathing painted: they just stand
    const walking = step >= 0 && !(appearance.outfit && pose >= POSE.BREATH);
    // only the plain average sheet has the poses painted after STAND; the others stand
    const has = pose <= POSE.STAND || (build === 'average' && !appearance.outfit);
    const { outfit } = appearance;
    const walkCell = outfit ? OUTFIT_WALK_CELL : WALK_CELL[build];
    const cell = walking ? walkCell + step : (POSE_TO_CELL[pose >= POSE.TAP ? POSE.FLAT + 1 : pose >= POSE.BREATH ? POSE.IDLE : has ? pose : POSE.STAND] ?? 0);
    // the cells past the end of NECKS are lone arms, which have no head
    const neck = walking && outfit ? OUTFIT_WALK_NECKS[outfit][step] : NECKS[build][cell];
    const [nx, ny, angle] = neck ?? [0, 0, 0];
    const late = !walking && cell >= GIANT_AS_AVERAGE_FROM;
    const s = late ? scale : headScale;
    const [dx, dy] = (!walking && CELL_SHIFT[cell]) || [0, 0];
    const left = x + (dx - 384) * s;
    const top = y + (dy - (late ? FLOOR_Y.average : FLOOR_Y[build])) * s;
    const h = HEAD_SCALE * headScale;
    const behind = FROM_BEHIND.has(cell);
    const headFirst = !behind && ARM_OVER_HEAD.has(cell);
    const drawHead = () => {
      ctx.save();
      ctx.translate(left + nx * s, top + ny * s);
      ctx.rotate((angle * Math.PI) / 180);
      const [hx, hy] = behind ? [BACK_NECK_X, BACK_NECK_Y] : [HEAD_NECK_X, HEAD_NECK_Y];
      ctx.drawImage(behind ? back : front, -hx * h, -hy * h, 768 * h, 768 * h);
      ctx.restore();
    };
    const body = paintBody(appearance, cell, size, primary, options.hasBelt ?? false);
    ctx.save();
    // a head hanging past the edge of its frame would otherwise turn up in the frame next to it
    if (clip) {
      ctx.beginPath();
      ctx.rect(...clip);
      ctx.clip();
    }
    if (neck && headFirst) drawHead();
    ctx.drawImage(body, left, top, 768 * s, 768 * s);
    if (neck && !headFirst) drawHead();
    ctx.restore();
    // one of these per pose: a phone counts them all until they are collected, so give each back now
    body.width = body.height = 0;
  }
  front.width = front.height = back.width = back.height = 0;
}

// wide enough that the cut frames added under the poses keep the sheet within a phone's texture limit
const SHEET_COLUMNS = 8;
export const DOLL_SHEET_W = DOLL_FRAME_W * SHEET_COLUMNS;
export const DOLL_SHEET_H = DOLL_FRAME_H * Math.ceil(DOLL_FRAME_COUNT / SHEET_COLUMNS);

export function dollFrameOrigin(frame: number): [x: number, y: number] {
  return [(frame % SHEET_COLUMNS) * DOLL_FRAME_W, Math.floor(frame / SHEET_COLUMNS) * DOLL_FRAME_H];
}

export function drawDollSheet(
  ctx: CanvasRenderingContext2D,
  appearance: WrestlerAppearance,
  options: DollOptions = {}
): void {
  const poses = Array.from({ length: DOLL_FRAME_COUNT }, (_, pose) => {
    const [fx, fy] = dollFrameOrigin(pose);
    // an empty row above and below, or one man's boots show over the head of the man in the next frame
    const clip = [fx, fy + 1, DOLL_FRAME_W, DOLL_FRAME_H - 3] as const;
    return { pose, x: fx + DOLL_FRAME_W / 2, y: fy + FRAME_FEET_Y, clip };
  });
  drawDoll(ctx, appearance, poses, FRAME_SCALE, options);
}
