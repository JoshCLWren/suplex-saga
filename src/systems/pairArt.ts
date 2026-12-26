/**
 * Moves painted as two men. Each man is his own layer, painted without a head and to fit the other,
 * for every build. Here the layers are coloured, given each wrestler's own head, and stacked.
 */
import { PAIR_DATA } from '../data/moves/pairs';
import type { MoveKey, PoseName } from '../data/moves/format';
import type { WrestlerAppearance } from '../types';
import { loadImage } from './loadImage';
import { HEAD_SCALE, paintHead, tintByRegion } from './paperDoll';

/** A frame is the painted cell (768x1024) with room around it, at half size. */
export const PAIR_FRAME = 768;
const PAD = 192;
const FRAMES = 8;
interface PairData {
  standing: number;
  small: number;
  at: number[];
  headsA: number[][];
  headsB: number[][];
  planted: (number | null)[];
  mirrored: number[];
  headOver: number[];
  end: number;
  pairs: Record<string, { b: number[]; headA: number[]; headB: number[]; floor: number }[]>;
}
/** The moves that are painted as two men, by move id. Sheet names start with `art`. */
export const PAIR_MOVES: Record<string, { art: string; data: PairData }> = PAIR_DATA;
/** The median painted skin of the pair art, divided out before the wrestler's own goes on. */
const SKIN_REF = [228, 152, 108] as const;
/** Painted pixels from feet to crown of the wrestlers the heads were sized for. */
const DOLL_STANDING = 613;

const pose = (p: PoseName, x: number) => ({ p, x, y: 0, r: 0, f: 1 as const });
/**
 * What the move engine sees: timing, noises, and where the two are left. They finish the way the move's own
 * last key has them (down, or still up). A move that is blocked or dodged breaks off after the second picture.
 */
export function pairKeys(move: string, written: MoveKey[] = [], lands = true): MoveKey[] {
  const { at, end } = PAIR_MOVES[move].data;
  const last = written[written.length - 1];
  const downD = last ? last.d.p === 'onback' : true;
  const downA = last ? last.a.p === 'onback' : end < 0;
  const a = pose(downA ? last?.a.p ?? 'onback' : 'stand', downA ? 0 : -0.4);
  const d = pose(downD ? last?.d.p ?? 'onback' : 'stand', end);
  const start: MoveKey[] = [
    { t: 0, a: pose('walk', -0.8), d: pose('stand', 0), e: 'steady' },
    { t: at[0], a: pose('stand', -0.4), d: pose('stand', 0), e: 'steady' },
  ];
  if (!lands) return [...start, { t: at[2], a: pose('stand', -0.4), d: pose('stand', 0), e: 'steady', fx: 'hit' }, { t: at[3], a: pose('stand', -0.4), d: pose('stand', 0), e: 'steady' }];
  return [
    ...start,
    { t: at[3], a: pose('stand', -0.4), d: pose('stand', 0), e: 'steady', fx: 'crowd' },
    { t: at[5], a: pose('stand', -0.4), d: pose('stand', 0), e: 'steady', fx: 'whoosh' },
    { t: at[6], a, d, e: 'snap', fx: 'slam' },
    { t: at[7] + 650, a, d, e: 'steady' },
  ];
}

/** When the move reaches a picture. */
export const pairTime = (move: string, k: number): number => PAIR_MOVES[move].data.at[k];

export const pairPicture = (move: string, ms: number): number => PAIR_MOVES[move].data.at.filter((t) => ms >= t).length - 1;

export interface Point {
  x: number;
  y: number;
}

/** Where one man of a painted picture is, in frame pixels: under the middle of his body, and at his head. */
export interface PairMan {
  body: number;
  head: Point;
}

/** A point of a painted picture on screen, the picture hung by `anchor` at (x, floor). */
export const pairPoint = (point: Point, anchor: Point, unit: number, flip: boolean, x: number, floor: number): Point => ({
  x: x + (flip ? -1 : 1) * (point.x - anchor.x) * unit,
  y: floor + (point.y - anchor.y) * unit,
});

export interface PairSheet {
  canvas: HTMLCanvasElement;
  /** Per picture, the point (in frame pixels) that belongs on the mat where the move is done. */
  anchors: { x: number; y: number }[];
  /** Frame pixels from feet to crown of a standing man. */
  standing: number;
  /** Both men in each picture, the one doing the move first. */
  men: PairMan[][];
}

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

// Loaded when a move is first used, and only the last few kept: all of them at once is far more memory
// than a phone has. One file per move and build holds that build's three layers and their masks.
const packs = new Map<string, Promise<void>>();
const ready = new Map<string, HTMLImageElement>();
const KEEP = 6;

const packsFor = (move: string, a: string, b: string): string[] => [...new Set([a, b])].map((build) => `${PAIR_MOVES[move].art}_${build}`);
const filesOf = (pack: string): string[] => {
  const cut = pack.lastIndexOf('_');
  const [art, build] = [pack.slice(0, cut), pack.slice(cut + 1)];
  return ['a', 'b', 'front'].flatMap((role) => [`${art}_${role}_${build}.webp`, `${art}_${role}_${build}_mask.png`]);
};

async function openPack(pack: string): Promise<void> {
  const response = await fetch(`assets/sprites/pairs/${pack}.bin`);
  if (!response.ok) throw new Error(`${response.status} ${pack}`);
  const data = await response.arrayBuffer();
  const headLength = new DataView(data).getUint32(0, true);
  const files: [string, number][] = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, headLength)));
  let at = 4 + headLength;
  await Promise.all(
    files.map(async ([name, size]) => {
      const url = URL.createObjectURL(new Blob([data.slice(at, at + size)], { type: name.endsWith('.png') ? 'image/png' : 'image/webp' }));
      at += size;
      try {
        ready.set(name, await loadImage(url));
      } finally {
        URL.revokeObjectURL(url);
      }
    })
  );
}

/** Fetch one move's layers for these two builds. */
export async function loadPairArt(move: string, a: string, b: string): Promise<void> {
  await Promise.all(
    packsFor(move, a, b).map((pack) => {
      const asked = packs.get(pack) ?? openPack(pack);
      packs.delete(pack); // to the back of the queue: the oldest is dropped first
      packs.set(pack, asked);
      return asked.catch((error) => {
        packs.delete(pack);
        throw error;
      });
    })
  );
  for (const old of [...packs.keys()].slice(0, Math.max(0, packs.size - KEEP))) {
    packs.delete(old);
    for (const file of filesOf(old)) ready.delete(file);
  }
}

export const pairArtReady = (move: string, a: string, b: string): boolean =>
  packsFor(move, a, b).every((pack) => filesOf(pack).every((file) => ready.has(file)));

/** One man's layer in his colours, all eight pictures. */
function dressed(key: string, a: WrestlerAppearance): HTMLCanvasElement {
  const art = ready.get(`${key}.webp`)!;
  const [canvas, ctx] = canvasOf(art.width, art.height);
  ctx.drawImage(ready.get(`${key}_mask.png`)!, 0, 0);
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

export function composePair(move: string, a: WrestlerAppearance, b: WrestlerAppearance, scale: number): PairSheet {
  const { art, data } = PAIR_MOVES[move];
  const frames = data.pairs[`${a.build}_${b.build}`];
  const layers = {
    a: dressed(`${art}_a_${a.build}`, a),
    b: dressed(`${art}_b_${b.build}`, b),
    front: dressed(`${art}_front_${a.build}`, a),
  };
  const heads = [a, b].map((man) => {
    const canvas = paintHead(man, man.primaryColor);
    return { canvas, middle: painted(canvas.getContext('2d')!, 0, 0, canvas.width, canvas.height) };
  });
  // half-size frame pixels per pixel of the head canvas
  const headPx = (768 * HEAD_SCALE * (data.standing / DOLL_STANDING)) / 2;
  const [full, ctx] = canvasOf(PAIR_FRAME * 4, PAIR_FRAME * 2);
  ctx.imageSmoothingQuality = 'high';
  const men: PairMan[][] = [];
  const anchors = frames.map((f, k) => {
    const [ox, oy] = [(k % 4) * PAIR_FRAME, Math.floor(k / 4) * PAIR_FRAME];
    const layer = (sheet: HTMLCanvasElement, dx: number, dy: number) =>
      ctx.drawImage(sheet, (k % 4) * 384, Math.floor(k / 4) * 512, 384, 512, ox + PAD + dx, oy + PAD + dy, 384, 512);
    const head = (who: number, at: number[], [tilt, left]: number[]) => {
      const { canvas, middle } = heads[who];
      // the last picture is scaled up as a whole when shown, so its heads go on that much smaller
      const s = (headPx * ([a, b][who].build === 'giant' ? 1.2 : 1)) / canvas.width / pairScale(move, k);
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
    const over = data.headOver.includes(k);
    if (!over) head(1, f.headB, data.headsB[k]);
    layer(layers.front, 0, 0);
    if (over) head(1, f.headB, data.headsB[k]);
    head(0, f.headA, data.headsA[k]);
    ctx.restore();
    men.push(
      [layers.a, layers.b].map((sheet, who) => {
        const at = who ? f.headB : f.headA;
        const body = painted(sheet.getContext('2d')!, (k % 4) * 384, Math.floor(k / 4) * 512, 384, 512);
        return { body: PAD + (who ? f.b[0] / 2 : 0) + body.x, head: { x: PAD + at[0] / 2, y: PAD + at[1] / 2 } };
      }),
    );
    const planted = data.planted[k];
    if (planted !== null) return { x: PAD + planted / 2, y: PAD + f.floor / 2 };
    const whole = painted(ctx, ox, oy, PAIR_FRAME, PAIR_FRAME);
    return { x: whole.x, y: whole.bottom };
  });
  for (const c of [...Object.values(layers), ...heads.map((h) => h.canvas)]) c.width = c.height = 0;
  const [canvas, small] = canvasOf(full.width * scale, full.height * scale);
  small.imageSmoothingQuality = 'high';
  small.drawImage(full, 0, 0, canvas.width, canvas.height);
  full.width = full.height = 0;
  return { canvas, anchors, men, standing: data.standing / 2 };
}

export const PAIR_FRAMES = FRAMES;
/** The last pictures were painted facing the other way round, and the very last one smaller. */
export const pairMirrored = (move: string, k: number): boolean => PAIR_MOVES[move].data.mirrored.includes(k);
export const pairScale = (move: string, k: number): number => (k === 7 ? PAIR_MOVES[move].data.small : 1);
