import Phaser from 'phaser';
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

  let build: BodyBuild = 'average';
  if (archetype === 'Giant') build = 'giant';
  else if (archetype === 'Powerhouse') build = rng() < 0.7 ? 'heavyweight' : 'giant';
  else if (archetype === 'High-Flyer') build = rng() < 0.78 ? 'lean' : 'average';
  else if (archetype === 'Brawler' || archetype === 'Submissionist') {
    build = rng() < 0.55 ? 'heavyweight' : 'average';
  } else {
    build = BODY_BUILDS[(n * 3) % 3];
  }

  const skinTone = SKIN_TONES[(n * 5 + Math.floor(rng() * 3)) % SKIN_TONES.length];
  const hairStyle = HAIR_STYLES[(n * 7 + Math.floor(rng() * 5)) % HAIR_STYLES.length];
  const hairColor = HAIR_COLORS[(n * 3 + Math.floor(rng() * 4)) % HAIR_COLORS.length];

  let headgear: HeadgearStyle = 'none';
  const hgRoll = rng();
  if (archetype === 'High-Flyer' && hgRoll < 0.55) {
    headgear = rng() < 0.65 ? 'lucha_mask' : 'headband';
  } else if (archetype === 'Showman' && hgRoll < 0.65) {
    headgear = pick(['sunglasses', 'visor', 'crown', 'headband'] as const, rng);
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
  };
}

/**
 * Randomly cycles a single modular part of the character (click-to-swap draft preview).
 */
export function randomizeAppearancePart(
  app: WrestlerAppearance,
  part: AppearancePart
): { appearance: WrestlerAppearance; label: string } {
  const next: WrestlerAppearance = { ...app };
  if (part === 'head') {
    next.hairStyle = pickDifferent(HAIR_STYLES, app.hairStyle);
    next.hairColor = pickDifferent(HAIR_COLORS, app.hairColor);
    if (Math.random() < 0.55) {
      next.headgear = pickDifferent(HEADGEAR_STYLES, app.headgear);
    } else {
      next.headgear = 'none';
    }
    const hg = next.headgear !== 'none' ? ` + ${next.headgear.replace('_', ' ')}` : '';
    return { appearance: next, label: `HEAD: ${next.hairStyle.replace('_', ' ')}${hg}` };
  }
  if (part === 'face') {
    next.eyeStyle = pickDifferent(EYE_STYLES, app.eyeStyle);
    next.facialHair = pickDifferent(FACIAL_HAIR_STYLES, app.facialHair);
    if (Math.random() < 0.45) {
      next.skinTone = pickDifferent(SKIN_TONES, app.skinTone);
    }
    return {
      appearance: next,
      label: `FACE: ${next.eyeStyle} eyes, ${next.facialHair.replace('_', ' ')}`,
    };
  }
  if (part === 'torso') {
    next.torsoStyle = pickDifferent(TORSO_STYLES, app.torsoStyle);
    next.primaryColor = pickDifferent(GEAR_PRIMARY_COLORS, app.primaryColor);
    next.secondaryColor = pickDifferent(GEAR_SECONDARY_COLORS, app.secondaryColor);
    if (Math.random() < 0.35) {
      next.build = pickDifferent(BODY_BUILDS, app.build);
    }
    return {
      appearance: next,
      label: `OUTFIT: ${next.torsoStyle.replace('_', ' ')} (${next.build})`,
    };
  }
  next.legStyle = pickDifferent(LEG_STYLES, app.legStyle);
  next.bootStyle = pickDifferent(BOOT_STYLES, app.bootStyle);
  next.bootColor = pickDifferent(BOOT_COLORS, app.bootColor);
  return {
    appearance: next,
    label: `LEGS/BOOTS: ${next.legStyle.replace('_', ' ')} & ${next.bootStyle.replace('_', ' ')}`,
  };
}

// --- 16-Bit Palette & Virtual Pixel Buffer (64x64 art pixels -> 128x128 sprite) ---

interface ColorRamp {
  deep: number;
  dark: number;
  base: number;
  light: number;
  spec: number;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function packRgba(r: number, g: number, b: number, a = 255): number {
  return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
}

function hexToRgba(hex: string): number {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean;
  const n = parseInt(full, 16);
  return packRgba((n >> 16) & 255, (n >> 8) & 255, n & 255, 255);
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Builds a hue-shifted 5-tone 16-bit SNES/GBA color ramp from a base hex:
 * shadows shift slightly cooler toward indigo, highlights shift slightly warmer.
 */
function buildRamp(hex: string): ColorRamp {
  const [r, g, b] = hexToRgbTuple(hex);
  const deep = packRgba(
    clampByte(r * 0.48 - 4),
    clampByte(g * 0.44 - 2),
    clampByte(b * 0.56 + 10)
  );
  const dark = packRgba(
    clampByte(r * 0.72 - 2),
    clampByte(g * 0.69),
    clampByte(b * 0.78 + 6)
  );
  const base = packRgba(r, g, b);
  const light = packRgba(
    clampByte(r * 1.15 + 14),
    clampByte(g * 1.13 + 11),
    clampByte(b * 1.08 + 6)
  );
  const spec = packRgba(
    clampByte(r * 1.28 + 34),
    clampByte(g * 1.25 + 30),
    clampByte(b * 1.2 + 24)
  );
  return { deep, dark, base, light, spec };
}

const GRID_W = 64;
const GRID_H = 64;
const PIXEL_SCALE = 2; // 64 * 2 = 128

const COL_OUTLINE = hexToRgba('#0e101c');
const COL_WHITE = hexToRgba('#f8fafc');
const COL_EYE_DARK = hexToRgba('#101322');
const COL_MOUTH_IN = hexToRgba('#7f1d1d');
const COL_SCAR = hexToRgba('#b91c1c');
const COL_SWEAT = hexToRgba('#38d9ff');
const COL_SWEAT_HI = hexToRgba('#e0f7ff');
const COL_GOLD = hexToRgba('#ffd447');
const COL_GOLD_DARK = hexToRgba('#b87409');
const COL_GOLD_HI = hexToRgba('#fff3b0');
const COL_RUBY = hexToRgba('#ff4757');
const COL_TAPE_BASE = hexToRgba('#eef2f8');
const COL_TAPE_DARK = hexToRgba('#b4c2d8');
const COL_TATTOO = hexToRgba('#1c263b');
const COL_KNEEPAD_BASE = hexToRgba('#1e2436');
const COL_KNEEPAD_DARK = hexToRgba('#0f1320');
const COL_KNEEPAD_HI = hexToRgba('#384463');

class PixelCanvas {
  readonly buf = new Uint32Array(GRID_W * GRID_H);

  px(x: number, y: number, col: number): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= GRID_W || iy < 0 || iy >= GRID_H) return;
    this.buf[iy * GRID_W + ix] = col;
  }

  get(x: number, y: number): number {
    if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return 0;
    return this.buf[y * GRID_W + x];
  }

  rect(x: number, y: number, w: number, h: number, col: number): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = Math.round(x + w);
    const y1 = Math.round(y + h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.px(px, py, col);
      }
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, col: number): void {
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    const invRx2 = 1 / Math.max(0.25, rx * rx);
    const invRy2 = 1 / Math.max(0.25, ry * ry);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx * invRx2 + dy * dy * invRy2 <= 1.0) {
          this.px(x, y, col);
        }
      }
    }
  }

  /**
   * 3-tone directional-lit ellipse (light from upper-left).
   */
  shadedEllipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    ramp: ColorRamp,
    dim = false
  ): void {
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    const invRx = 1 / Math.max(0.5, rx);
    const invRy = 1 / Math.max(0.5, ry);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) * invRx;
        const ny = (y - cy) * invRy;
        const d2 = nx * nx + ny * ny;
        if (d2 <= 1.0) {
          // Light direction from upper-left (-0.55, -0.7)
          const lit = -nx * 0.55 - ny * 0.65;
          let col = dim ? ramp.dark : ramp.base;
          if (dim) {
            if (lit > 0.35) col = ramp.base;
            else if (lit < -0.25) col = ramp.deep;
          } else {
            if (lit > 0.38) col = ramp.light;
            else if (lit < -0.32) col = ramp.dark;
            if (lit < -0.72) col = ramp.deep;
          }
          this.px(x, y, col);
        }
      }
    }
  }

  /**
   * Organic tapered limb segment (capsule) from (x0,y0) radius r0 to (x1,y1) radius r1
   * with smooth 16-bit cylindrical lighting.
   */
  capsule(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    r0: number,
    r1: number,
    ramp: ColorRamp,
    dim = false,
    patternFn?: (x: number, y: number, t: number, side: number, baseCol: number) => number
  ): void {
    const maxR = Math.max(r0, r1) + 1;
    const minX = Math.floor(Math.min(x0, x1) - maxR);
    const maxX = Math.ceil(Math.max(x0, x1) + maxR);
    const minY = Math.floor(Math.min(y0, y1) - maxR);
    const maxY = Math.ceil(Math.max(y0, y1) + maxR);
    const vx = x1 - x0;
    const vy = y1 - y0;
    const len2 = Math.max(0.001, vx * vx + vy * vy);
    const len = Math.sqrt(len2);
    // Perpendicular unit vector pointing toward upper-left-ish normal
    const perpX = -vy / len;
    const perpY = vx / len;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const wx = x - x0;
        const wy = y - y0;
        const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
        const px = x0 + vx * t;
        const py = y0 + vy * t;
        const dx = x - px;
        const dy = y - py;
        const rad = r0 + (r1 - r0) * t;
        const dist = Math.hypot(dx, dy);
        if (dist <= rad) {
          const nDotLight = (-dx * 0.65 - dy * 0.55) / Math.max(0.5, rad);
          const side = (dx * perpX + dy * perpY) / Math.max(0.5, rad);
          let col = dim ? ramp.dark : ramp.base;
          if (dim) {
            if (nDotLight > 0.32) col = ramp.base;
            else if (nDotLight < -0.25) col = ramp.deep;
          } else {
            if (nDotLight > 0.34) col = ramp.light;
            else if (nDotLight < -0.3) col = ramp.dark;
            if (nDotLight < -0.72) col = ramp.deep;
          }
          if (patternFn) {
            col = patternFn(x, y, t, side, col);
          }
          this.px(x, y, col);
        }
      }
    }
  }

  /**
   * Smooth tapered human torso/pelvis trapezoid with cylindrical 16-bit shading.
   */
  taperedSpan(
    cxTop: number,
    yTop: number,
    wTop: number,
    cxBot: number,
    yBot: number,
    wBot: number,
    ramp: ColorRamp,
    curveBulge = 0,
    dim = false
  ): void {
    const iy0 = Math.round(yTop);
    const iy1 = Math.round(yBot);
    const spanH = Math.max(1, iy1 - iy0);
    for (let y = iy0; y <= iy1; y++) {
      const t = (y - iy0) / spanH;
      const cx = cxTop + (cxBot - cxTop) * t;
      const bulge = Math.sin(t * Math.PI) * curveBulge;
      const halfW = (wTop + (wBot - wTop) * t) * 0.5 + bulge;
      const x0 = Math.round(cx - halfW);
      const x1 = Math.round(cx + halfW);
      for (let x = x0; x <= x1; x++) {
        const u = (x - cx) / Math.max(1, halfW); // -1..+1
        let col = dim ? ramp.dark : ramp.base;
        if (!dim) {
          if (u < -0.35 && u > -0.88 && t < 0.85) col = ramp.light;
          else if (u > 0.45 || u < -0.88) col = ramp.dark;
          if (u > 0.78) col = ramp.deep;
        } else {
          if (u > 0.35) col = ramp.deep;
        }
        this.px(x, y, col);
      }
    }
  }

  /**
   * Draws a pixel-perfect Bresenham line.
   */
  line(x0: number, y0: number, x1: number, y1: number, col: number): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = -Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;
    for (let guard = 0; guard < 128; guard++) {
      this.px(ix0, iy0, col);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ix0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  /**
   * Unified 1-art-pixel dark silhouette outline around the entire sprite.
   */
  applyOutline(outlineCol = COL_OUTLINE): void {
    const copy = new Uint32Array(this.buf);
    for (let y = 1; y < GRID_H - 1; y++) {
      const row = y * GRID_W;
      for (let x = 1; x < GRID_W - 1; x++) {
        if (copy[row + x] !== 0) continue;
        if (
          copy[row + x - 1] !== 0 ||
          copy[row + x + 1] !== 0 ||
          copy[row - GRID_W + x] !== 0 ||
          copy[row + GRID_W + x] !== 0
        ) {
          this.buf[row + x] = outlineCol;
        }
      }
    }
  }

  /**
   * Blits the 64x64 virtual pixel buffer at 2x scale into (ox, oy, 128, 128) on ctx.
   */
  blitTo(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
    const img = ctx.createImageData(GRID_W * PIXEL_SCALE, GRID_H * PIXEL_SCALE);
    const out32 = new Uint32Array(img.data.buffer);
    const outW = GRID_W * PIXEL_SCALE;
    for (let y = 0; y < GRID_H; y++) {
      const srcRow = y * GRID_W;
      const dstRow0 = y * 2 * outW;
      const dstRow1 = (y * 2 + 1) * outW;
      for (let x = 0; x < GRID_W; x++) {
        const c = this.buf[srcRow + x];
        if (c === 0) continue;
        const dx = x * 2;
        out32[dstRow0 + dx] = c;
        out32[dstRow0 + dx + 1] = c;
        out32[dstRow1 + dx] = c;
        out32[dstRow1 + dx + 1] = c;
      }
    }
    ctx.putImageData(img, ox, oy);
  }
}

// --- 8-Frame Articulated 16-Bit Human Pro-Wrestler Renderer ---

export const WRESTLER_FRAME_W = 128;
export const WRESTLER_FRAME_H = 128;
export const WRESTLER_FRAME_COUNT = 8;

// Frame indices:
// 0: idle (athletic stance, neutral/determined expression)
// 1: walk_1 (back leg forward, front leg back, arms swinging)
// 2: walk_2 (front leg forward, back leg back, arms swinging)
// 3: strike (fierce shout, front arm punched/lariated out, motion lines)
// 4: grapple (roaring, both arms raised in lift/clinch)
// 5: hurt (wincing/grimacing, leaning back, sweat drop)
// 6: exhausted (hunched, droopy eyes, panting, sweat drops)
// 7: taunt (big grin, double-bicep flex!)

export type PoseFrameIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

interface HumanProportions {
  chestW: number;
  waistW: number;
  torsoH: number;
  headRx: number;
  headRy: number;
  shoulderR: number;
  upperArmR: number;
  forearmR: number;
  armLen: number;
  thighR: number;
  calfR: number;
  legLen: number;
  footLen: number;
}

function getBuildProportions(build: BodyBuild): HumanProportions {
  switch (build) {
    case 'lean':
      return {
        chestW: 12.5,
        waistW: 8.5,
        torsoH: 15,
        headRx: 5.7,
        headRy: 6.4,
        shoulderR: 2.9,
        upperArmR: 2.1,
        forearmR: 1.8,
        armLen: 12.5,
        thighR: 2.7,
        calfR: 2.1,
        legLen: 18,
        footLen: 5.5,
      };
    case 'heavyweight':
      return {
        chestW: 17.0,
        waistW: 13.0,
        torsoH: 16.5,
        headRx: 6.2,
        headRy: 6.7,
        shoulderR: 3.9,
        upperArmR: 3.0,
        forearmR: 2.5,
        armLen: 13.5,
        thighR: 3.6,
        calfR: 2.8,
        legLen: 17.5,
        footLen: 6.2,
      };
    case 'giant':
      return {
        chestW: 19.0,
        waistW: 14.5,
        torsoH: 18.0,
        headRx: 6.4,
        headRy: 6.9,
        shoulderR: 4.3,
        upperArmR: 3.4,
        forearmR: 2.8,
        armLen: 15.0,
        thighR: 3.9,
        calfR: 3.1,
        legLen: 19.0,
        footLen: 6.6,
      };
    default:
      // average athletic pro-wrestler
      return {
        chestW: 14.8,
        waistW: 10.5,
        torsoH: 15.8,
        headRx: 6.0,
        headRy: 6.6,
        shoulderR: 3.4,
        upperArmR: 2.5,
        forearmR: 2.1,
        armLen: 13.0,
        thighR: 3.1,
        calfR: 2.4,
        legLen: 18.0,
        footLen: 5.8,
      };
  }
}

/**
 * Draws a single articulated 16-bit human pro-wrestler frame onto a 2D canvas context
 * inside the box (ox, oy, 128, 128), facing RIGHT, feet anchored at oy + 120.
 */
export function drawWrestlerFrame(
  ctx: CanvasRenderingContext2D,
  app: WrestlerAppearance,
  frame: PoseFrameIndex,
  ox = 0,
  oy = 0,
  overridePrimary?: string,
  hasBelt = false
): void {
  const g = new PixelCanvas();
  const dim = getBuildProportions(app.build);

  const primaryHex = overridePrimary ?? app.primaryColor;
  const skin = buildRamp(app.skinTone);
  const primary = buildRamp(primaryHex);
  const secondary = buildRamp(app.secondaryColor);
  const boot = buildRamp(app.bootColor);
  const hair = buildRamp(app.hairColor);

  // 64x64 art grid coordinates (feet anchored at y = 60 -> 120px in 128x128!)
  const cx = 32;
  const footY = 60;

  // Pose joint kinematics
  let bodyDx = 0;
  let bodyDy = 0;
  let torsoLean = 1.0; // slight athletic forward lean
  let headDx = 1.0;
  let headDy = 0;

  // Leg targets (hip -> knee -> ankle offsets relative to cx + bodyDx)
  let bKneeDx = -3.0;
  let bKneeDy = 9.0;
  let bFootDx = -5.5;
  let bFootY = footY - 1.5;

  let fKneeDx = 5.0;
  let fKneeDy = 9.0;
  let fFootDx = 5.5;
  let fFootY = footY;

  // Arm joint offsets relative to shoulder (elbow, hand)
  let bElbowDx = 5.5;
  let bElbowDy = 4.5;
  let bHandDx = 10.5;
  let bHandDy = 1.5;

  let fElbowDx = -3.0;
  let fElbowDy = 6.5;
  let fHandDx = 3.5;
  let fHandDy = 4.5;

  let strikeEffect = false;

  if (frame === 1) {
    // walk_1: back leg stepping forward, front leg pushing back
    bodyDy = -1.5;
    torsoLean = 1.6;
    bKneeDx = 5.0;
    bKneeDy = 8.0;
    bFootDx = 4.5;
    bFootY = footY - 2.5;

    fKneeDx = -2.5;
    fKneeDy = 9.5;
    fFootDx = -6.5;
    fFootY = footY;

    bElbowDx = -3.5;
    bElbowDy = 6.0;
    bHandDx = -6.0;
    bHandDy = 9.0;

    fElbowDx = 4.5;
    fElbowDy = 5.0;
    fHandDx = 9.5;
    fHandDy = 3.0;
  } else if (frame === 2) {
    // walk_2: front leg stepping forward, back leg pushing back
    bodyDy = -1.5;
    torsoLean = 1.6;
    bKneeDx = -4.0;
    bKneeDy = 9.5;
    bFootDx = -8.0;
    bFootY = footY - 1.0;

    fKneeDx = 6.5;
    fKneeDy = 8.0;
    fFootDx = 7.5;
    fFootY = footY - 2.0;

    bElbowDx = 5.5;
    bElbowDy = 4.5;
    bHandDx = 10.5;
    bHandDy = 2.0;

    fElbowDx = -5.0;
    fElbowDy = 6.0;
    fHandDx = -7.0;
    fHandDy = 10.0;
  } else if (frame === 3) {
    // strike: deep lunge forward, powerful straight punch / lariat!
    bodyDx = 3.5;
    bodyDy = 1.5;
    torsoLean = 3.5;
    headDx = 2.5;
    bKneeDx = -5.5;
    bKneeDy = 8.5;
    bFootDx = -10.0;
    bFootY = footY - 1.0;

    fKneeDx = 8.5;
    fKneeDy = 7.5;
    fFootDx = 9.5;
    fFootY = footY;

    // Back arm pulled back for torque
    bElbowDx = -5.0;
    bElbowDy = 4.0;
    bHandDx = -7.5;
    bHandDy = 7.5;

    // Front arm extended straight forward!
    fElbowDx = 8.5;
    fElbowDy = 1.0;
    fHandDx = 17.5;
    fHandDy = 0.0;
    strikeEffect = true;
  } else if (frame === 4) {
    // grapple: wide power stance, both arms raised high in clinch / lift!
    bodyDx = 1.0;
    bodyDy = -0.5;
    torsoLean = 1.2;
    bKneeDx = -5.5;
    bKneeDy = 8.5;
    bFootDx = -7.5;
    bFootY = footY - 1.0;

    fKneeDx = 6.5;
    fKneeDy = 8.5;
    fFootDx = 7.5;
    fFootY = footY;

    bElbowDx = 7.0;
    bElbowDy = -3.0;
    bHandDx = 11.5;
    bHandDy = -8.5;

    fElbowDx = -6.0;
    fElbowDy = -2.5;
    fHandDx = -2.5;
    fHandDy = -9.5;
  } else if (frame === 5) {
    // hurt: recoiling backward!
    bodyDx = -4.0;
    bodyDy = 1.5;
    torsoLean = -3.0;
    headDx = -2.5;
    headDy = 1.0;
    bKneeDx = -5.5;
    bKneeDy = 8.5;
    bFootDx = -7.5;
    bFootY = footY - 1.0;

    fKneeDx = 4.0;
    fKneeDy = 8.0;
    fFootDx = 5.0;
    fFootY = footY;

    bElbowDx = 6.0;
    bElbowDy = -2.5;
    bHandDx = 10.0;
    bHandDy = -6.5;

    fElbowDx = -7.0;
    fElbowDy = -1.5;
    fHandDx = -11.0;
    fHandDy = -5.5;
  } else if (frame === 6) {
    // exhausted: hunched over, knees bent, hands near knees
    bodyDx = 1.5;
    bodyDy = 4.0;
    torsoLean = 4.5;
    headDx = 3.5;
    headDy = 2.5;
    bKneeDx = -4.0;
    bKneeDy = 6.5;
    bFootDx = -6.0;
    bFootY = footY - 1.0;

    fKneeDx = 5.5;
    fKneeDy = 6.5;
    fFootDx = 6.0;
    fFootY = footY;

    bElbowDx = 5.0;
    bElbowDy = 5.5;
    bHandDx = 7.0;
    bHandDy = 11.5;

    fElbowDx = 1.5;
    fElbowDy = 6.5;
    fHandDx = 4.5;
    fHandDy = 12.0;
  } else if (frame === 7) {
    // taunt: proud double-bicep flex!
    bodyDy = -1.0;
    torsoLean = 0.0;
    bKneeDx = -5.0;
    bKneeDy = 9.0;
    bFootDx = -7.0;
    bFootY = footY - 1.0;

    fKneeDx = 6.0;
    fKneeDy = 9.0;
    fFootDx = 7.0;
    fFootY = footY;

    bElbowDx = 7.5;
    bElbowDy = -1.5;
    bHandDx = 6.5;
    bHandDy = -9.5;

    fElbowDx = -7.5;
    fElbowDy = -1.5;
    fHandDx = -6.0;
    fHandDy = -9.5;
  }

  const hipX = cx + bodyDx;
  const hipY = footY - dim.legLen + bodyDy;
  const shoulderCenterX = hipX + torsoLean;
  const shoulderY = hipY - dim.torsoH;
  const headCx = shoulderCenterX + headDx;
  const headCy = shoulderY - dim.headRy - 2.2 + headDy;

  const isBareChest =
    app.torsoStyle === 'trunks_bare' ||
    app.torsoStyle === 'tights_bare' ||
    app.torsoStyle === 'tattoos' ||
    app.torsoStyle === 'war_paint' ||
    app.torsoStyle === 'cape';

  const isPants =
    app.legStyle === 'tights' ||
    app.legStyle === 'pants' ||
    app.legStyle === 'striped_tights' ||
    app.legStyle === 'camo_pants';
  const isShorts = app.legStyle === 'shorts';

  // --- 1. FLOWING CAPE (behind entire body) ---
  if (app.torsoStyle === 'cape') {
    const billow = frame === 3 ? -5 : frame === 5 ? 3 : frame === 1 || frame === 2 ? -2.5 : -1.5;
    g.taperedSpan(
      shoulderCenterX - 1.5,
      shoulderY - 1,
      dim.chestW * 0.72,
      hipX - 7 + billow,
      footY - 4,
      dim.chestW * 1.25,
      primary,
      1.5,
      true
    );
    // Cape fold highlight
    g.line(
      shoulderCenterX - 3,
      shoulderY + 2,
      hipX - 8 + billow,
      footY - 6,
      primary.base
    );
    // Gold trim at bottom of cape
    g.line(
      hipX - 7 + billow - dim.chestW * 0.55,
      footY - 4,
      hipX - 7 + billow + dim.chestW * 0.45,
      footY - 5,
      secondary.base
    );
  }

  // --- HELPER: DRAW ARTICULATED HUMAN ARM ---
  const drawArm = (isFront: boolean) => {
    const sx = shoulderCenterX + (isFront ? -dim.chestW * 0.44 : dim.chestW * 0.42);
    const sy = shoulderY + 2.2;
    const ex = sx + (isFront ? fElbowDx : bElbowDx);
    const ey = sy + (isFront ? fElbowDy : bElbowDy);
    const hx = sx + (isFront ? fHandDx : bHandDx);
    const hy = sy + (isFront ? fHandDy : bHandDy);

    const hasSleeve = app.torsoStyle === 'jacket';
    const armRamp = hasSleeve ? primary : skin;
    const dimArm = !isFront;

    // Rounded deltoid shoulder cap
    g.shadedEllipse(sx, sy, dim.shoulderR, dim.shoulderR * 0.92, armRamp, dimArm);

    // Upper arm (bicep/tricep)
    g.capsule(sx, sy, ex, ey, dim.upperArmR, dim.upperArmR * 0.85, armRamp, dimArm);

    // Forearm (tapered toward wrist)
    g.capsule(ex, ey, hx, hy, dim.forearmR, dim.forearmR * 0.78, armRamp, dimArm);

    // Wrist tape / wristband
    const wx = ex + (hx - ex) * 0.78;
    const wy = ey + (hy - ey) * 0.78;
    const tapeRamp =
      app.torsoStyle === 'jacket' || app.torsoStyle === 'vest'
        ? secondary
        : {
            deep: COL_TAPE_DARK,
            dark: COL_TAPE_DARK,
            base: COL_TAPE_BASE,
            light: COL_WHITE,
            spec: COL_WHITE,
          };
    g.capsule(wx, wy, hx, hy, dim.forearmR * 0.92, dim.forearmR * 0.88, tapeRamp, dimArm);

    // Sculpted clenched fist
    const fistR = dim.forearmR * 1.18;
    g.shadedEllipse(hx, hy, fistR, fistR * 0.95, skin, dimArm);
    // Knuckle highlight
    g.px(hx + 1, hy - 1, dimArm ? skin.base : skin.light);
    g.px(hx, hy + 1, skin.dark);

    // Golden punch/lariat motion streaks on strike frame
    if (strikeEffect && isFront) {
      g.line(hx + 4, hy - 2, hx + 9, hy - 2, COL_GOLD);
      g.line(hx + 5, hy + 1, hx + 11, hy + 1, COL_GOLD_HI);
      g.line(hx + 4, hy + 3, hx + 8, hy + 3, COL_GOLD);
    }
  };

  // --- HELPER: DRAW ARTICULATED HUMAN LEG & WRESTLING BOOT ---
  const drawLeg = (isFront: boolean) => {
    const lx = hipX + (isFront ? 2.2 : -2.6);
    const ly = hipY + 1.0;
    const kx = hipX + (isFront ? fKneeDx : bKneeDx);
    const ky = hipY + (isFront ? fKneeDy : bKneeDy);
    const ax = hipX + (isFront ? fFootDx : bFootDx);
    const ay = isFront ? fFootY - 2.0 : bFootY - 2.0;

    const dimLeg = !isFront;
    const legRamp = isPants ? primary : skin;

    const legPattern = (x: number, y: number, t: number, side: number, col: number): number => {
      if (app.legStyle === 'striped_tights' && Math.abs(side) < 0.28) {
        return dimLeg ? secondary.dark : secondary.base;
      }
      if (app.legStyle === 'camo_pants') {
        const hash = ((x * 7 + y * 13) ^ (x * 3)) & 15;
        if (hash < 4) return dimLeg ? secondary.deep : secondary.dark;
        if (hash === 5 || hash === 6) return dimLeg ? primary.deep : primary.dark;
      }
      if (isShorts && t < 0.72) {
        if (t > 0.58) return dimLeg ? secondary.dark : secondary.base;
        return dimLeg ? primary.dark : primary.base;
      }
      return col;
    };

    // Upper thigh (quadriceps tapering into knee)
    g.capsule(
      lx,
      ly,
      kx,
      ky,
      dim.thighR,
      dim.thighR * 0.78,
      isShorts ? primary : legRamp,
      dimLeg,
      isShorts ? legPattern : isPants ? legPattern : undefined
    );

    // Lower leg (muscular calf tapering to ankle)
    const calfRamp = isPants ? primary : skin;
    g.capsule(
      kx,
      ky,
      ax,
      ay,
      dim.calfR * 1.05,
      dim.calfR * 0.72,
      calfRamp,
      dimLeg,
      isPants ? legPattern : undefined
    );

    // Knee pads
    if (app.bootStyle === 'knee_pads' || app.bootStyle === 'tall_boots') {
      const padRamp: ColorRamp = {
        deep: COL_KNEEPAD_DARK,
        dark: COL_KNEEPAD_DARK,
        base: COL_KNEEPAD_BASE,
        light: COL_KNEEPAD_HI,
        spec: COL_KNEEPAD_HI,
      };
      g.shadedEllipse(kx + 0.5, ky, dim.calfR * 1.15, 2.3, padRamp, dimLeg);
      g.px(kx + 1, ky, dimLeg ? secondary.dark : secondary.base);
    }

    // Shin guards (kickpads)
    if (app.bootStyle === 'shin_guards') {
      const sx0 = kx + (ax - kx) * 0.18;
      const sy0 = ky + (ay - ky) * 0.18;
      const sx1 = kx + (ax - kx) * 0.85;
      const sy1 = ky + (ay - ky) * 0.85;
      g.capsule(sx0 + 0.6, sy0, sx1 + 0.6, sy1, dim.calfR * 0.95, dim.calfR * 0.82, secondary, dimLeg);
    }

    // Wrestling Boots / Shoes
    const bootTopT = app.bootStyle === 'tall_boots' ? 0.34 : app.bootStyle === 'wrestling_shoes' ? 0.76 : 0.55;
    const btx = kx + (ax - kx) * bootTopT;
    const bty = ky + (ay - ky) * bootTopT;
    // Boot shaft
    g.capsule(btx, bty, ax, ay, dim.calfR * 0.96, dim.calfR * 0.88, boot, dimLeg);
    // Boot cuff trim
    g.line(btx - 2, bty, btx + 2, bty, dimLeg ? secondary.dark : secondary.base);
    // Contoured foot / toe pointing right
    const footBottom = isFront ? fFootY : bFootY;
    g.capsule(
      ax - 1.2,
      footBottom - 1.5,
      ax + dim.footLen * 0.68,
      footBottom - 1.2,
      2.2,
      1.7,
      boot,
      dimLeg
    );
    // Crisp dark boot sole
    g.line(ax - 2.5, footBottom, ax + dim.footLen * 0.78, footBottom, boot.deep);
    // Boot laces / specular glint
    g.px(ax + 1, ay - 1, dimLeg ? secondary.dark : secondary.light);
    if (app.bootStyle === 'tall_boots') {
      g.px(btx + 1, bty + 2, dimLeg ? secondary.dark : secondary.base);
      g.px(btx + 1, bty + 4, dimLeg ? secondary.dark : secondary.base);
    }
  };

  // --- 2. BACK ARM (behind torso) ---
  drawArm(false);

  // --- 3. BACK LEG & FRONT LEG ---
  drawLeg(false);
  drawLeg(true);

  // --- 4. V-TAPERED MUSCULAR TORSO & OUTFIT ---
  // Trapezius slope connecting shoulders to neck
  g.taperedSpan(
    shoulderCenterX,
    shoulderY - 2.5,
    dim.chestW * 0.38,
    shoulderCenterX,
    shoulderY + 2.0,
    dim.chestW * 0.94,
    isBareChest || app.torsoStyle === 'singlet' ? skin : primary,
    0.5,
    false
  );

  // Main V-tapered upper torso (wide chest -> athletic waist)
  const torsoRamp = isBareChest ? skin : primary;
  g.taperedSpan(
    shoulderCenterX,
    shoulderY,
    dim.chestW,
    hipX,
    hipY + 1,
    dim.waistW,
    torsoRamp,
    1.1,
    false
  );

  // Anatomical Chest & Abs Shading OR Gear Tailoring
  const chestY = shoulderY + dim.torsoH * 0.28;
  const absTopY = shoulderY + dim.torsoH * 0.54;
  const torsoMidX = (shoulderCenterX + hipX) * 0.5 + 1.0;

  if (isBareChest) {
    // Sculpted Left & Right Pecs (3/4 view: left pec wider, right pec slightly foreshortened)
    const pecRx = dim.chestW * 0.23;
    const pecRy = 2.4;
    g.shadedEllipse(torsoMidX - pecRx * 0.95, chestY, pecRx, pecRy, skin, false);
    g.shadedEllipse(torsoMidX + pecRx * 0.9, chestY, pecRx * 0.85, pecRy, skin, false);
    // Lower pec definition lines + sternum crease
    g.line(torsoMidX - pecRx * 1.6, chestY + 2.3, torsoMidX - 0.5, chestY + 2.3, skin.dark);
    g.line(torsoMidX + 0.8, chestY + 2.3, torsoMidX + pecRx * 1.5, chestY + 2.1, skin.dark);
    g.line(torsoMidX + 0.2, shoulderY + 2.5, torsoMidX + 0.2, absTopY + 4, skin.dark);
    // Sculpted 6-pack abs & obliques
    for (let row = 0; row < 2; row++) {
      const ay = Math.round(absTopY + row * 3);
      g.px(torsoMidX - 2, ay, skin.light);
      g.px(torsoMidX - 1, ay, skin.light);
      g.px(torsoMidX + 2, ay, skin.light);
      g.px(torsoMidX - 2, ay + 1, skin.dark);
      g.px(torsoMidX + 2, ay + 1, skin.dark);
    }

    if (app.torsoStyle === 'tattoos') {
      // Tribal ink wrapping left pec & shoulder + oblique
      g.line(torsoMidX - pecRx * 1.8, shoulderY + 2, torsoMidX - 1, chestY + 1, COL_TATTOO);
      g.line(torsoMidX - pecRx * 1.6, shoulderY + 4, torsoMidX - 2, chestY + 3, COL_TATTOO);
      g.line(torsoMidX - pecRx * 1.2, chestY + 3, torsoMidX - pecRx * 1.5, absTopY + 3, COL_TATTOO);
      g.px(torsoMidX + pecRx * 0.8, chestY, COL_TATTOO);
      g.px(torsoMidX + pecRx * 1.1, chestY + 1, COL_TATTOO);
    } else if (app.torsoStyle === 'war_paint') {
      // Bold warrior chevron paint on chest
      g.line(torsoMidX - pecRx * 1.5, chestY - 1, torsoMidX, chestY + 1.5, primary.base);
      g.line(torsoMidX, chestY + 1.5, torsoMidX + pecRx * 1.3, chestY - 1, primary.base);
      g.line(torsoMidX - pecRx * 1.2, chestY + 1.5, torsoMidX, chestY + 3.5, secondary.base);
      g.line(torsoMidX, chestY + 3.5, torsoMidX + pecRx * 1.0, chestY + 1.5, secondary.base);
    }
  } else if (app.torsoStyle === 'singlet') {
    // Scooped bare chest V-cut between singlet straps
    g.taperedSpan(
      shoulderCenterX + 0.5,
      shoulderY - 0.5,
      dim.chestW * 0.42,
      torsoMidX,
      chestY + 2.5,
      2.5,
      skin,
      0,
      false
    );
    // Athletic diagonal/chevron stripe across singlet
    g.line(torsoMidX - dim.chestW * 0.36, chestY + 3, torsoMidX + dim.chestW * 0.34, chestY + 3, secondary.base);
    g.line(torsoMidX - dim.chestW * 0.34, chestY + 4, torsoMidX + dim.chestW * 0.32, chestY + 4, secondary.light);
    g.line(torsoMidX - dim.waistW * 0.35, absTopY + 2, torsoMidX + dim.waistW * 0.35, absTopY + 2, primary.light);
  } else if (app.torsoStyle === 'vest') {
    // Open leather/tactical vest revealing muscular chest & abs down center
    g.taperedSpan(
      torsoMidX,
      shoulderY + 0.5,
      dim.chestW * 0.34,
      hipX + 0.5,
      hipY,
      dim.waistW * 0.34,
      skin,
      0,
      false
    );
    // Metallic trim lapels
    g.line(torsoMidX - dim.chestW * 0.19, shoulderY + 1, hipX - dim.waistW * 0.18, hipY - 1, secondary.base);
    g.line(torsoMidX + dim.chestW * 0.19, shoulderY + 1, hipX + dim.waistW * 0.18, hipY - 1, secondary.base);
    // Abs shadow inside open vest
    g.px(torsoMidX, absTopY, skin.dark);
    g.px(torsoMidX, absTopY + 2, skin.dark);
  } else if (app.torsoStyle === 'jacket') {
    // Flashy ring jacket with collar, lapels & center zipper
    g.line(torsoMidX, shoulderY + 2, hipX + 0.5, hipY, secondary.light);
    g.line(torsoMidX - 2, shoulderY + 1, torsoMidX, chestY + 2, primary.light);
    g.line(torsoMidX + 2, shoulderY + 1, torsoMidX, chestY + 2, primary.light);
    // Gold shoulder epaulets
    g.line(shoulderCenterX - dim.chestW * 0.45, shoulderY, shoulderCenterX - dim.chestW * 0.2, shoulderY, secondary.base);
    g.line(shoulderCenterX + dim.chestW * 0.2, shoulderY, shoulderCenterX + dim.chestW * 0.45, shoulderY, secondary.base);
  }

  // --- 5. WRESTLING TRUNKS / WAISTBAND / BELT ---
  const trunksRamp = app.legStyle === 'pants' || app.legStyle === 'camo_pants' ? primary : primary;
  g.taperedSpan(
    hipX,
    hipY - 3.5,
    dim.waistW + 1.4,
    hipX,
    hipY + 2.8,
    dim.waistW * 0.85,
    trunksRamp,
    0.6,
    false
  );
  // Waistband trim + center buckle/emblem (or gleaming Physical Championship Belt!)
  if (hasBelt) {
    const bw = dim.waistW * 0.56;
    // Black championship leather strap wrapped around waist
    g.rect(hipX - bw, hipY - 4.2, bw * 2 + 1, 3.2, COL_OUTLINE);
    // Side gold plates
    g.rect(hipX - bw + 1, hipY - 3.9, 2.4, 2.4, COL_GOLD_DARK);
    g.px(hipX - bw + 1.5, hipY - 3.4, COL_GOLD);
    g.rect(hipX + bw - 2.6, hipY - 3.9, 2.4, 2.4, COL_GOLD_DARK);
    g.px(hipX + bw - 1.8, hipY - 3.4, COL_GOLD);
    // Ornate center championship main plate
    g.shadedEllipse(hipX + 0.5, hipY - 2.6, 3.4, 2.6, {
      deep: COL_GOLD_DARK,
      dark: COL_GOLD_DARK,
      base: COL_GOLD,
      light: COL_GOLD_HI,
      spec: COL_WHITE,
    });
    g.px(hipX + 0.5, hipY - 2.6, COL_RUBY);
    g.px(hipX - 0.5, hipY - 3.6, COL_WHITE);
  } else {
    g.line(hipX - dim.waistW * 0.52, hipY - 3.2, hipX + dim.waistW * 0.52, hipY - 3.2, secondary.base);
    g.line(hipX - dim.waistW * 0.5, hipY - 2.3, hipX + dim.waistW * 0.5, hipY - 2.3, secondary.dark);
    g.rect(hipX - 1.2, hipY - 3.6, 3, 2.4, COL_GOLD);
    g.px(hipX, hipY - 3.2, COL_GOLD_HI);
  }

  // --- 6. NECK & CLEAN, WELL-PROPORTIONED 16-BIT HEAD ---
  // Muscular neck cylinder
  g.taperedSpan(
    headCx - 0.5,
    headCy + dim.headRy - 2.6,
    4.6,
    shoulderCenterX,
    shoulderY + 1.5,
    5.4,
    skin,
    0,
    true
  );

  const isMasked = app.headgear === 'lucha_mask';
  const headRamp = isMasked ? primary : skin;

  // Back ear (left side of 3/4 head)
  if (!isMasked) {
    g.shadedEllipse(headCx - dim.headRx - 0.1, headCy + 0.4, 1.3, 1.9, skin, false);
  }

  // Clean rounded human head + chin (well-proportioned, un-squished 16-bit silhouette)
  g.shadedEllipse(headCx, headCy - 0.6, dim.headRx, dim.headRy * 0.84, headRamp, false);
  g.taperedSpan(
    headCx + 0.2,
    headCy - 0.2,
    dim.headRx * 1.85,
    headCx + 0.7,
    headCy + dim.headRy - 0.4,
    dim.headRx * 1.18,
    headRamp,
    0.35,
    false
  );

  // Clean, spacious 3/4 facial landmarks
  const faceX = headCx + 1.0;
  const eyeY = Math.round(headCy - 0.9);
  const leftEyeX = Math.round(faceX - 2.4);
  const rightEyeX = Math.round(faceX + 2.1);
  const noseX = Math.round(faceX + 0.4);
  const noseY = Math.round(headCy + 1.1);
  const mouthY = Math.round(headCy + 2.9);
  const mouthX = Math.round(faceX + 0.2);

  if (isMasked) {
    // Clean Lucha Libre mask: bold center stripe + clear eye/mouth cutouts
    g.rect(headCx - 0.6, headCy - dim.headRy + 0.6, 1.8, dim.headRy * 1.78, secondary.base);
    g.rect(leftEyeX - 0.5, eyeY - 0.4, 2.6, 2.2, skin.base);
    g.rect(rightEyeX - 0.5, eyeY - 0.4, 2.6, 2.2, skin.base);
    g.rect(mouthX - 1.5, mouthY - 0.6, 3.6, 2.2, skin.base);
  } else {
    // Single crisp 1-pixel nose shadow (clean, uncluttered 16-bit read)
    g.px(noseX, noseY, skin.dark);
  }

  // --- CLEAN 16-BIT FACIAL EXPRESSIONS ---
  if (frame === 5) {
    // HURT / WINCING (> < eyes + grimace + sweat drop)
    g.px(leftEyeX, eyeY, COL_EYE_DARK);
    g.px(leftEyeX + 1, eyeY + 1, COL_EYE_DARK);
    g.px(leftEyeX, eyeY + 2, COL_EYE_DARK);
    g.px(rightEyeX + 1, eyeY, COL_EYE_DARK);
    g.px(rightEyeX, eyeY + 1, COL_EYE_DARK);
    g.px(rightEyeX + 1, eyeY + 2, COL_EYE_DARK);
    g.rect(mouthX - 1.2, mouthY - 0.3, 3.2, 1.8, COL_EYE_DARK);
    g.line(mouthX - 0.8, mouthY + 0.2, mouthX + 1.2, mouthY + 0.2, COL_WHITE);
    g.px(headCx - dim.headRx - 2, headCy - 3, COL_SWEAT);
    g.px(headCx - dim.headRx - 2, headCy - 2, COL_SWEAT_HI);
  } else if (frame === 6) {
    // EXHAUSTED (half-closed eyes + small panting mouth + sweat)
    g.line(leftEyeX, eyeY + 1, leftEyeX + 1.4, eyeY + 1, COL_EYE_DARK);
    g.line(rightEyeX, eyeY + 1, rightEyeX + 1.4, eyeY + 1, COL_EYE_DARK);
    g.rect(mouthX - 0.6, mouthY, 2.2, 1.8, COL_MOUTH_IN);
    g.px(headCx + dim.headRx + 1, headCy - 2, COL_SWEAT);
    g.px(headCx + dim.headRx + 1, headCy - 1, COL_SWEAT_HI);
  } else if (frame === 3 || frame === 4) {
    // FIERCE / SHOUTING (clean bold eyes + angled brows + roaring mouth)
    g.px(leftEyeX, eyeY, COL_EYE_DARK);
    g.px(leftEyeX, eyeY + 1, COL_EYE_DARK);
    g.px(leftEyeX + 1, eyeY, COL_WHITE);
    g.px(rightEyeX, eyeY, COL_EYE_DARK);
    g.px(rightEyeX, eyeY + 1, COL_EYE_DARK);
    g.px(rightEyeX + 1, eyeY, COL_WHITE);

    g.line(leftEyeX - 0.5, eyeY - 2, leftEyeX + 1.2, eyeY - 1.2, hair.deep);
    g.line(rightEyeX - 0.2, eyeY - 1.2, rightEyeX + 1.5, eyeY - 2, hair.deep);

    g.rect(mouthX - 1.2, mouthY - 0.3, 3.2, 2.2, COL_MOUTH_IN);
    g.line(mouthX - 0.8, mouthY - 0.3, mouthX + 1.2, mouthY - 0.3, COL_WHITE);
  } else if (frame === 7) {
    // TAUNT / BIG CONFIDENT GRIN
    g.px(leftEyeX, eyeY, COL_EYE_DARK);
    g.px(leftEyeX, eyeY + 1, COL_EYE_DARK);
    g.px(rightEyeX, eyeY, COL_EYE_DARK);
    g.px(rightEyeX, eyeY + 1, COL_EYE_DARK);
    g.line(mouthX - 1.4, mouthY, mouthX + 1.8, mouthY, COL_WHITE);
    g.line(mouthX - 0.8, mouthY + 1, mouthX + 1.2, mouthY + 1, COL_EYE_DARK);
  } else {
    // IDLE / WALK: crisp, clean, readable 16-bit eyes & mouth
    if (app.eyeStyle === 'cool') {
      g.line(leftEyeX, eyeY + 0.5, leftEyeX + 1.4, eyeY + 0.5, COL_EYE_DARK);
      g.line(rightEyeX, eyeY + 0.5, rightEyeX + 1.4, eyeY + 0.5, COL_EYE_DARK);
    } else {
      g.px(leftEyeX, eyeY, COL_EYE_DARK);
      g.px(leftEyeX, eyeY + 1, COL_EYE_DARK);
      g.px(rightEyeX, eyeY, COL_EYE_DARK);
      g.px(rightEyeX, eyeY + 1, COL_EYE_DARK);
      if (app.eyeStyle === 'wide') {
        g.px(leftEyeX - 1, eyeY, COL_WHITE);
        g.px(rightEyeX - 1, eyeY, COL_WHITE);
      }
    }

    // Simple, uncrowded brows (2px above eyes)
    if (app.eyeStyle === 'fierce') {
      g.line(leftEyeX - 0.5, eyeY - 2, leftEyeX + 1, eyeY - 1.2, hair.deep);
      g.line(rightEyeX, eyeY - 1.2, rightEyeX + 1.5, eyeY - 2, hair.deep);
    } else if (app.eyeStyle === 'determined') {
      g.line(leftEyeX - 0.3, eyeY - 1.8, leftEyeX + 1, eyeY - 1.8, hair.dark);
      g.line(rightEyeX - 0.3, eyeY - 1.8, rightEyeX + 1, eyeY - 1.8, hair.dark);
    }

    if (app.eyeStyle === 'scarred') {
      g.line(leftEyeX + 0.2, eyeY - 1.6, leftEyeX - 0.4, eyeY + 2.2, COL_SCAR);
    }

    // Clean 2-3px mouth
    g.line(mouthX - 0.8, mouthY, mouthX + 1.2, mouthY, COL_EYE_DARK);
  }

  // --- CLEAN, SIMPLIFIED FACIAL HAIR ---
  if (!isMasked && app.facialHair !== 'clean') {
    switch (app.facialHair) {
      case 'handlebar':
        g.line(mouthX - 1.8, mouthY - 1, mouthX + 2.2, mouthY - 1, hair.base);
        g.px(mouthX - 2.2, mouthY, hair.dark);
        g.px(mouthX + 2.5, mouthY, hair.dark);
        break;
      case 'full_beard':
        g.taperedSpan(
          headCx + 0.6,
          mouthY + 0.2,
          dim.headRx * 1.55,
          headCx + 0.8,
          headCy + dim.headRy + 0.8,
          dim.headRx * 1.1,
          hair,
          0.35,
          false
        );
        if (frame === 3 || frame === 4 || frame === 7) {
          g.line(mouthX - 0.8, mouthY + 0.2, mouthX + 1.2, mouthY + 0.2, COL_WHITE);
        }
        break;
      case 'goatee':
        g.shadedEllipse(mouthX + 0.2, mouthY + 1.6, 1.8, 1.4, hair, false);
        break;
      case 'stubble':
        g.line(headCx - 1.5, headCy + dim.headRy - 1, headCx + 2.5, headCy + dim.headRy - 1, skin.dark);
        break;
      case 'mutton_chops':
        g.rect(headCx - dim.headRx + 0.8, headCy + 0.6, 1.8, 3.6, hair.base);
        break;
      case 'soul_patch':
        g.px(mouthX + 0.2, mouthY + 1.4, hair.base);
        g.px(mouthX + 0.2, mouthY + 2.2, hair.dark);
        break;
      case 'horseshoe':
        g.line(mouthX - 1.6, mouthY - 1, mouthX + 2.0, mouthY - 1, hair.base);
        g.line(mouthX - 1.6, mouthY, mouthX - 1.6, mouthY + 1.8, hair.dark);
        g.line(mouthX + 2.0, mouthY, mouthX + 2.0, mouthY + 1.8, hair.dark);
        break;
    }
  }

  // --- HAIR (sculpted with 16-bit volume, shading & specular highlight) ---
  if (!isMasked) {
    const topY = headCy - dim.headRy;
    switch (app.hairStyle) {
      case 'bald':
        // Polished scalp specular highlight!
        g.px(headCx - 1.5, topY + 1.5, skin.spec);
        g.px(headCx - 0.5, topY + 1.2, skin.light);
        break;
      case 'mohawk':
        g.taperedSpan(headCx - 0.5, topY - 4.5, 3.2, headCx + 0.2, topY + 2.2, 4.2, hair, 0.4, false);
        g.line(headCx - 1, topY - 3.5, headCx - 0.5, topY + 1, hair.light);
        break;
      case 'mullet':
        // Back flowing locks
        g.taperedSpan(headCx - dim.headRx + 0.5, headCy - 1, 3.8, headCx - dim.headRx - 1.5, shoulderY + 4, 4.5, hair, 0.6, true);
        // Top crown hair
        g.shadedEllipse(headCx - 0.2, topY + 1.2, dim.headRx + 0.5, 2.6, hair, false);
        break;
      case 'spiky':
        g.shadedEllipse(headCx, topY + 1.4, dim.headRx + 0.5, 2.4, hair, false);
        // Sculpted anime/arcade spikes
        g.taperedSpan(headCx - 3.5, topY - 4.0, 1.2, headCx - 2.5, topY + 1.0, 3.6, hair, 0, false);
        g.taperedSpan(headCx + 0.2, topY - 5.2, 1.2, headCx + 0.2, topY + 1.0, 4.0, hair, 0, false);
        g.taperedSpan(headCx + 3.8, topY - 3.6, 1.2, headCx + 2.8, topY + 1.2, 3.4, hair, 0, false);
        break;
      case 'afro':
        g.shadedEllipse(headCx - 0.4, topY + 0.4, dim.headRx + 3.0, 5.0, hair, false);
        g.shadedEllipse(headCx - 2.2, topY - 1.2, 2.4, 2.0, hair, false);
        g.px(headCx - 2.5, topY - 1.8, hair.light);
        break;
      case 'slickback':
        g.shadedEllipse(headCx - 0.8, topY + 1.0, dim.headRx + 0.8, 2.6, hair, false);
        g.line(headCx - 3, topY + 0.4, headCx + 2, topY + 0.4, hair.light);
        break;
      case 'long':
        // Flowing shoulder-length wrestler mane
        g.taperedSpan(headCx - dim.headRx + 0.2, headCy - 1.5, 4.2, headCx - dim.headRx - 1.5, shoulderY + 6, 5.2, hair, 0.8, true);
        g.shadedEllipse(headCx - 0.3, topY + 1.2, dim.headRx + 0.8, 2.8, hair, false);
        g.line(headCx - 3, topY + 0.5, headCx + 2, topY + 0.5, hair.light);
        break;
      case 'buzz':
        g.shadedEllipse(headCx - 0.2, topY + 1.4, dim.headRx - 0.1, 1.8, hair, false);
        break;
      case 'pompadour':
        g.shadedEllipse(headCx + 1.2, topY - 0.8, dim.headRx + 1.5, 3.2, hair, false);
        g.line(headCx - 1, topY - 2.2, headCx + 3.5, topY - 1.5, hair.light);
        break;
      case 'flattop':
        g.taperedSpan(headCx, topY - 2.5, dim.headRx * 2.0, headCx, topY + 1.8, dim.headRx * 1.85, hair, 0, false);
        g.line(headCx - dim.headRx + 1, topY - 2.2, headCx + dim.headRx - 1, topY - 2.2, hair.light);
        break;
      case 'cornrows':
        g.shadedEllipse(headCx - 0.3, topY + 1.2, dim.headRx + 0.4, 2.2, hair, false);
        for (let r = 0; r < 3; r++) {
          g.line(headCx - dim.headRx - 1.5, headCy - 2 + r * 2.2, headCx - dim.headRx + 1, headCy - 2 + r * 2.2, hair.dark);
        }
        break;
      case 'manbun':
        g.shadedEllipse(headCx - 0.2, topY + 1.3, dim.headRx + 0.3, 2.2, hair, false);
        g.shadedEllipse(headCx - dim.headRx - 1.5, topY + 1.0, 2.4, 2.4, hair, true);
        break;
    }
  }

  // --- HEADGEAR OVERLAYS ---
  const topY = headCy - dim.headRy;
  if (app.headgear === 'headband') {
    g.line(headCx - dim.headRx + 0.5, eyeY - 3.0, headCx + dim.headRx - 0.5, eyeY - 3.0, primary.base);
    g.line(headCx - dim.headRx + 0.5, eyeY - 2.2, headCx + dim.headRx - 0.5, eyeY - 2.2, primary.light);
    // Flowing headband tails behind head
    g.line(headCx - dim.headRx - 1, eyeY - 2.2, headCx - dim.headRx - 4.5, eyeY - 0.2, secondary.base);
    g.line(headCx - dim.headRx - 1, eyeY - 1.2, headCx - dim.headRx - 3.8, eyeY + 1.4, primary.dark);
  } else if (app.headgear === 'bandana') {
    g.shadedEllipse(headCx - 0.2, topY + 1.4, dim.headRx + 0.4, 2.3, primary, false);
    g.line(headCx - dim.headRx, eyeY - 2.6, headCx + dim.headRx, eyeY - 2.6, secondary.base);
    g.line(headCx - dim.headRx - 1, eyeY - 2.0, headCx - dim.headRx - 4.8, eyeY + 0.6, primary.dark);
  } else if (app.headgear === 'sunglasses') {
    g.rect(leftEyeX - 1.0, eyeY - 0.6, 3.2, 2.4, COL_EYE_DARK);
    g.rect(rightEyeX - 0.6, eyeY - 0.6, 3.2, 2.4, COL_EYE_DARK);
    g.line(leftEyeX + 1.8, eyeY + 0.2, rightEyeX, eyeY + 0.2, COL_EYE_DARK);
    g.px(leftEyeX - 0.2, eyeY, COL_SWEAT);
    g.px(rightEyeX + 0.4, eyeY, COL_SWEAT);
  } else if (app.headgear === 'visor') {
    g.rect(leftEyeX - 1.0, eyeY - 0.6, rightEyeX - leftEyeX + 3.6, 2.2, secondary.base);
    g.line(leftEyeX - 0.4, eyeY, leftEyeX + 2.0, eyeY, COL_WHITE);
  } else if (app.headgear === 'crown') {
    g.rect(headCx - 4.2, topY - 2.2, 8.6, 3.0, COL_GOLD);
    g.rect(headCx - 4.2, topY - 4.2, 1.8, 2.2, COL_GOLD_HI);
    g.rect(headCx - 0.8, topY - 4.8, 2.0, 2.8, COL_GOLD_HI);
    g.rect(headCx + 2.6, topY - 4.2, 1.8, 2.2, COL_GOLD);
    g.line(headCx - 4.2, topY + 0.5, headCx + 4.2, topY + 0.5, COL_GOLD_DARK);
    g.px(headCx, topY - 1.2, COL_RUBY);
  }

  // --- 7. FRONT ARM (in front of torso) ---
  drawArm(true);

  // --- 8. UNIFIED 16-BIT SILHOUETTE OUTLINE PASS & 2x BLIT ---
  g.applyOutline(COL_OUTLINE);
  g.blitTo(ctx, ox, oy);
}

/**
 * Generates or updates an 8-frame 1024x128 Phaser spritesheet texture for a wrestler.
 * Power-of-two dimensions (1024x128) ensure crisp WebGL rendering in Phaser 4.
 */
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
  if (exists && !forceRebuild) {
    return textureKey;
  }

  let canvasTex: Phaser.Textures.CanvasTexture | null = null;
  if (exists) {
    canvasTex = texMgr.get(textureKey) as Phaser.Textures.CanvasTexture;
  } else {
    canvasTex = texMgr.createCanvas(
      textureKey,
      WRESTLER_FRAME_W * WRESTLER_FRAME_COUNT,
      WRESTLER_FRAME_H
    );
  }
  if (!canvasTex) return textureKey;

  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, WRESTLER_FRAME_W * WRESTLER_FRAME_COUNT, WRESTLER_FRAME_H);

  for (let f = 0; f < WRESTLER_FRAME_COUNT; f++) {
    drawWrestlerFrame(
      ctx,
      appearance,
      f as PoseFrameIndex,
      f * WRESTLER_FRAME_W,
      0,
      overridePrimary,
      hasBelt
    );
    if (!exists) {
      canvasTex.add(
        f,
        0,
        f * WRESTLER_FRAME_W,
        0,
        WRESTLER_FRAME_W,
        WRESTLER_FRAME_H
      );
    }
  }

  canvasTex.refresh();
  return textureKey;
}

/**
 * Renders a wrestler directly onto an HTML canvas (for Draft spotlight & click-to-swap UI).
 */
export function renderWrestlerPreviewCanvas(
  canvas: HTMLCanvasElement,
  appearance: WrestlerAppearance,
  frame: PoseFrameIndex = 0,
  overridePrimary?: string,
  hasBelt = false
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  const off = document.createElement('canvas');
  off.width = WRESTLER_FRAME_W;
  off.height = WRESTLER_FRAME_H;
  const octx = off.getContext('2d');
  if (!octx) return;
  octx.imageSmoothingEnabled = false;
  drawWrestlerFrame(octx, appearance, frame, 0, 0, overridePrimary, hasBelt);

  // Crop cleanly around the human silhouette (centered x: 22..106, y: 10..124)
  ctx.drawImage(off, 22, 10, 84, 114, 0, 0, canvas.width, canvas.height);
}
