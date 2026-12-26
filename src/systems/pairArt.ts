/**
 * The two-man painted suplex. Each man is his own layer, painted without a head and to fit the other,
 * for every build. Here the layers are coloured, given each wrestler's own head, and stacked.
 */
import suplex from '../data/moves/suplexPair.json';
import type { MoveKey, PoseName } from '../data/moves/format';
import type { WrestlerAppearance } from '../types';
import { HEAD_SCALE, paintHead, tintByRegion } from './paperDoll';

/** A frame is the painted cell (768x1024) with room around it, at half size. */
export const PAIR_FRAME = 768;
const PAD = 192;
const FRAMES = 8;
/** Move time each picture comes up; before the first the two walk together. */
const AT = [220, 460, 680, 860, 1060, 1260, 1400, 1650] as const;
/** Where the man doing it is planted in each of the first six pictures (cell pixels). */
const PLANTED = [250, 268, 304, 322, 396, 598] as const;
/** Head tilt in degrees, clockwise, and which of them looks left. Read off the painted sheet. */
const HEADS_A = [[10], [30], [-15], [-10], [0], [-40], [90, 1], [90, 1]] as const;
const HEADS_B = [[-35, 1], [-70, 1], [-30, 1], [-20, 1], [180, 1], [150, 1], [-150], [-90]] as const;
/** The median painted skin of the pair art, divided out before the wrestler's own goes on. */
const SKIN_REF = [228, 152, 108] as const;
/** Painted pixels from feet to crown of the wrestlers the heads were sized for. */
const DOLL_STANDING = 613;

const pose = (p: PoseName, x: number) => ({ p, x, y: 0, r: 0, f: 1 as const });
/** What the move engine sees: timing, noises, and where the two are left lying. */
export const PAIR_KEYS: MoveKey[] = [
  { t: 0, a: pose('walk', -0.8), d: pose('stand', 0), e: 'steady' },
  { t: AT[0], a: pose('stand', -0.4), d: pose('stand', 0), e: 'steady' },
  { t: AT[3], a: pose('stand', -0.4), d: pose('stand', 0), e: 'steady', fx: 'crowd' },
  { t: AT[5], a: pose('stand', -0.4), d: pose('stand', 0), e: 'steady', fx: 'whoosh' },
  { t: AT[6], a: pose('onback', 0), d: pose('onback', -0.8), e: 'snap', fx: 'slam' },
  { t: 2300, a: pose('onback', 0), d: pose('onback', -0.8), e: 'steady' },
];

export const pairPicture = (ms: number): number => AT.filter((t) => ms >= t).length - 1;

export interface PairSheet {
  canvas: HTMLCanvasElement;
  /** Per picture, the point (in frame pixels) that belongs on the mat where the move is done. */
  anchors: { x: number; y: number }[];
  /** Frame pixels from feet to crown of a standing man. */
  standing: number;
}

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

// Loaded when a match first needs them, never at boot: all of them at once is more memory than a phone has to spare.
const images = new Map<string, HTMLImageElement>();
const asked = new Set<string>();
const keysFor = (build: string): string[] =>
  ['a', 'b', 'front'].flatMap((role) => [`suplex_${role}_${build}.webp`, `suplex_${role}_${build}_mask.png`]);

/** Start fetching the layers for these builds. */
export function loadPairArt(builds: Iterable<string>): void {
  for (const file of [...new Set(builds)].flatMap(keysFor)) {
    if (asked.has(file)) continue;
    asked.add(file);
    const image = new Image();
    image.onload = () => images.set(file, image);
    image.onerror = () => asked.delete(file);
    image.src = `assets/sprites/pairs/${file}`;
  }
}

/** Are the layers for these two here? Asks for them if not. */
export function pairArtReady(a: string, b: string): boolean {
  loadPairArt([a, b]);
  return [...keysFor(a), ...keysFor(b)].every((file) => images.has(file));
}

/** One man's layer in his colours, all eight pictures. */
function dressed(key: string, a: WrestlerAppearance): HTMLCanvasElement {
  const art = images.get(`${key}.webp`)!;
  const [canvas, ctx] = canvasOf(art.width, art.height);
  ctx.drawImage(images.get(`${key}_mask.png`)!, 0, 0);
  const mask = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(art, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  tintByRegion(img.data, mask, a, a.primaryColor, SKIN_REF);
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** The middle of what is actually painted on a canvas, and its edges. */
function painted(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const d = ctx.getImageData(x, y, w, h).data;
  let [left, right, top, bottom] = [w, 0, h, 0];
  for (let py = 0; py < h; py += 2)
    for (let px = 0; px < w; px += 2)
      if (d[(py * w + px) * 4 + 3] > 40) {
        left = Math.min(left, px);
        right = Math.max(right, px);
        top = Math.min(top, py);
        bottom = Math.max(bottom, py);
      }
  return { x: (left + right) / 2, y: (top + bottom) / 2, bottom };
}

export function composePair(a: WrestlerAppearance, b: WrestlerAppearance, scale: number): PairSheet {
  const frames = suplex.pairs[`${a.build}_${b.build}`];
  const layers = {
    a: dressed(`suplex_a_${a.build}`, a),
    b: dressed(`suplex_b_${b.build}`, b),
    front: dressed(`suplex_front_${a.build}`, a),
  };
  const heads = [a, b].map((man) => {
    const canvas = paintHead(man, man.primaryColor);
    return { canvas, middle: painted(canvas.getContext('2d')!, 0, 0, canvas.width, canvas.height) };
  });
  // half-size frame pixels per pixel of the head canvas
  const headPx = (768 * HEAD_SCALE * (suplex.standing / DOLL_STANDING)) / 2;
  const [full, ctx] = canvasOf(PAIR_FRAME * 4, PAIR_FRAME * 2);
  ctx.imageSmoothingQuality = 'high';
  const anchors = frames.map((f, k) => {
    const [ox, oy] = [(k % 4) * PAIR_FRAME, Math.floor(k / 4) * PAIR_FRAME];
    const layer = (sheet: HTMLCanvasElement, dx: number, dy: number) =>
      ctx.drawImage(sheet, (k % 4) * 384, Math.floor(k / 4) * 512, 384, 512, ox + PAD + dx, oy + PAD + dy, 384, 512);
    const head = (who: number, at: number[], [tilt, left]: readonly [number, number?]) => {
      const { canvas, middle } = heads[who];
      // the last picture is scaled up as a whole when shown, so its heads go on that much smaller
      const s = (headPx * ([a, b][who].build === 'giant' ? 1.2 : 1)) / canvas.width / pairScale(k);
      ctx.save();
      ctx.translate(ox + PAD + at[0] / 2, oy + PAD + at[1] / 2);
      ctx.rotate((tilt * Math.PI) / 180);
      ctx.scale(left ? -s : s, s);
      ctx.drawImage(canvas, -middle.x, -middle.y);
      ctx.restore();
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, PAIR_FRAME, PAIR_FRAME);
    ctx.clip();
    layer(layers.a, 0, 0);
    layer(layers.b, f.b[0] / 2, f.b[1] / 2);
    // going over and down, his head is in front of the arm that holds him
    if (k !== 6) head(1, f.headB, HEADS_B[k]);
    layer(layers.front, 0, 0);
    if (k === 6) head(1, f.headB, HEADS_B[k]);
    head(0, f.headA, HEADS_A[k]);
    ctx.restore();
    if (k < PLANTED.length) return { x: PAD + PLANTED[k] / 2, y: PAD + f.floor / 2 };
    const whole = painted(ctx, ox, oy, PAIR_FRAME, PAIR_FRAME);
    return { x: whole.x, y: whole.bottom };
  });
  for (const c of [...Object.values(layers), ...heads.map((h) => h.canvas)]) c.width = c.height = 0;
  const [canvas, small] = canvasOf(full.width * scale, full.height * scale);
  small.imageSmoothingQuality = 'high';
  small.drawImage(full, 0, 0, canvas.width, canvas.height);
  full.width = full.height = 0;
  return { canvas, anchors, standing: suplex.standing / 2 };
}

export const PAIR_FRAMES = FRAMES;
/** The last pictures were painted facing the other way round, and the very last one smaller. */
export const pairMirrored = (k: number): boolean => k >= 6;
export const pairScale = (k: number): number => (k === 7 ? suplex.small : 1);
